
from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException,
    Depends,
    Form,
)
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.services.face_service import face_service
from app.database import get_db
from app.models import Person, Memory

router = APIRouter(
    prefix="/api/faces",
    tags=["Facial Recognition"]
)


async def read_image(file: UploadFile):
    allowed_types = [
        "image/jpeg",
        "image/png",
        "image/webp",
    ]

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Please upload a JPG, PNG, or WEBP image."
        )

    image_bytes = await file.read()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty."
        )

    if len(image_bytes) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Image size must be below 5 MB."
        )

    return image_bytes


@router.post("/extract")
async def extract_face(
    file: UploadFile = File(...)
):
    image_bytes = await read_image(file)

    try:
        embedding = face_service.get_face_embedding(
            image_bytes
        )

        if embedding is None:
            raise HTTPException(
                status_code=404,
                detail="No face detected. Please try again."
            )

        return {
            "success": True,
            "message": "Face features extracted successfully.",
            "embedding_dimensions": len(embedding)
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Face processing failed."
        )


@router.post("/register/{patient_id}/{person_id}")
async def register_face(
    patient_id: int,
    person_id: int,
    file: UploadFile = File(...),
    consent_confirmed: bool = Form(...),
    db: Session = Depends(get_db),
):
    if consent_confirmed is not True:
        raise HTTPException(
            status_code=403,
            detail="Consent confirmation is required."
        )

    person = db.query(Person).filter(
        Person.id == person_id,
        Person.patient_id == patient_id
    ).first()

    if person is None:
        raise HTTPException(
            status_code=404,
            detail="Person not found for this patient."
        )

    if person.face_embedding is not None:
        raise HTTPException(
            status_code=409,
            detail="A face is already registered for this person."
        )

    image_bytes = await read_image(file)

    try:
        embedding = face_service.get_face_embedding(
            image_bytes
        )

        if embedding is None:
            raise HTTPException(
                status_code=404,
                detail="No face detected. Please try again."
            )

        if len(embedding) != 128:
            raise HTTPException(
                status_code=500,
                detail="Unexpected face embedding dimensions."
            )

        person.face_embedding = embedding

        db.commit()

        return {
            "success": True,
            "message": "Face registered successfully.",
            "person_id": person.id,
            "person_name": person.name,
            "embedding_dimensions": len(embedding)
        }

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Face registration failed."
        )


@router.post("/recognize/{patient_id}")
async def recognize_face(
    patient_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    image_bytes = await read_image(file)

    try:
        # Extract features from the uploaded image
        query_embedding = face_service.get_face_embedding(
            image_bytes
        )

        if query_embedding is None:
            raise HTTPException(
                status_code=404,
                detail="No face detected. Please try again."
            )

        # Fetch only registered people belonging to this patient
        registered_people = db.query(Person).filter(
            Person.patient_id == patient_id,
            Person.face_embedding.is_not(None)
        ).all()

        if not registered_people:
            return {
                "success": True,
                "recognized": False,
                "message": "No registered faces found for this patient."
            }

        # Compare the uploaded face with registered faces
        matches = []

        for person in registered_people:
            similarity = face_service.compare_faces(
                query_embedding,
                list(person.face_embedding)
            )

            matches.append({
                "person_id": person.id,
                "name": person.name,
                "relationship": person.relationship,
                "similarity": similarity
            })

        # Sort by similarity, highest first
        matches.sort(
            key=lambda item: item["similarity"],
            reverse=True
        )

        best_match = matches[0]

        # Initial threshold only; must be calibrated with test images
        recognition_threshold = 0.363

        if best_match["similarity"] < recognition_threshold:
            return {
                "success": True,
                "recognized": False,
                "message": "No confident match found.",
                "similarity": round(best_match["similarity"], 4)
            }

        # Return a candidate, not a confirmed identity
        return {
            "success": True,
            "recognized": True,
            "confirmation_required": True,
            "message": "A possible familiar person was found. Please confirm.",
            "candidate": {
                "person_id": best_match["person_id"],
                "name": best_match["name"],
                "relationship": best_match["relationship"],
                "similarity": round(
                    best_match["similarity"], 4
                )
            }
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Face recognition failed."
        )


@router.get("/context/{patient_id}/{person_id}")
async def get_person_context(
    patient_id: int,
    person_id: int,
    db: Session = Depends(get_db),
):
    # Verify that this person belongs to this patient
    person = db.query(Person).filter(
        Person.id == person_id,
        Person.patient_id == patient_id
    ).first()

    if person is None:
        raise HTTPException(
            status_code=404,
            detail="Person not found for this patient."
        )

    # Find saved memories mentioning this person's name
    search_pattern = f"%{person.name}%"

    related_memories = db.query(Memory).filter(
        Memory.patient_id == patient_id,
        or_(
            Memory.title.ilike(search_pattern),
            Memory.content.ilike(search_pattern)
        )
    ).order_by(Memory.id.desc()).all()

    return {
        "success": True,
        "person": {
            "id": person.id,
            "name": person.name,
            "relationship": person.relationship,
            "notes": person.notes
        },
        "memories": [
            {
                "id": memory.id,
                "category": memory.category,
                "title": memory.title,
                "content": memory.content
            }
            for memory in related_memories
        ],
        "message": (
            "Related memories retrieved successfully."
            if related_memories
            else "No saved memories were found for this person."
        )
    }
