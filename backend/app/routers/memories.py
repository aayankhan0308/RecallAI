
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Memory
from ..services.embeddings import generate_embedding

router = APIRouter(
    prefix="/api/memories",
    tags=["Memory Bank"],
)


class MemoryCreate(BaseModel):
    patient_id: int
    category: str
    title: str
    content: str


def memory_to_dict(memory):
    return {
        "id": memory.id,
        "patient_id": memory.patient_id,
        "category": memory.category,
        "title": memory.title,
        "content": memory.content,
    }


# 1. Get all memories for a patient
@router.get("/{patient_id}")
def get_memories(
    patient_id: int,
    db: Session = Depends(get_db),
):
    memories = (
        db.query(Memory)
        .filter(Memory.patient_id == patient_id)
        .order_by(Memory.created_at.desc())
        .all()
    )

    return [memory_to_dict(memory) for memory in memories]


# 2. Create memory and automatically generate embedding
@router.post("/")
def create_memory(
    memory_data: MemoryCreate,
    db: Session = Depends(get_db),
):
    text_to_embed = (
        f"Category: {memory_data.category}\n"
        f"Title: {memory_data.title}\n"
        f"Memory: {memory_data.content}"
    )

    # Generate embedding before saving the memory
    try:
        embedding = generate_embedding(text_to_embed)
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Embedding generation failed. Memory was not saved. Please try again.",
        )

    memory = Memory(
        patient_id=memory_data.patient_id,
        category=memory_data.category,
        title=memory_data.title,
        content=memory_data.content,
        embedding=embedding,
    )

    try:
        db.add(memory)
        db.commit()
        db.refresh(memory)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not save the memory to the database.",
        )

    return {
        "message": "Memory added and embedded successfully",
        "memory": memory_to_dict(memory),
        "embedding_generated": True,
    }


# 3. Delete memory
@router.delete("/{memory_id}")
def delete_memory(
    memory_id: int,
    db: Session = Depends(get_db),
):
    memory = (
        db.query(Memory)
        .filter(Memory.id == memory_id)
        .first()
    )

    if not memory:
        raise HTTPException(
            status_code=404,
            detail="Memory not found",
        )

    db.delete(memory)
    db.commit()

    return {
        "message": "Memory deleted successfully",
    }


# 4. Generate embeddings for older memories without embeddings
@router.post("/generate-embeddings")
def generate_memory_embeddings(
    db: Session = Depends(get_db),
):
    memories = (
        db.query(Memory)
        .filter(Memory.embedding.is_(None))
        .order_by(Memory.id)
        .all()
    )

    processed = []

    try:
        for memory in memories:
            text_to_embed = (
                f"Category: {memory.category}\n"
                f"Title: {memory.title}\n"
                f"Memory: {memory.content}"
            )

            memory.embedding = generate_embedding(text_to_embed)
            processed.append(memory.id)

        db.commit()

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Database error: {repr(error)}",
        )

    return {
        "message": "Embedding generation completed",
        "processed_memory_ids": processed,
        "count": len(processed),
    }


# 5. Semantic memory search
@router.get("/search/{patient_id}")
def search_memories(
    patient_id: int,
    query: str,
    db: Session = Depends(get_db),
):
    try:
        query_embedding = generate_embedding(query)

        distance = Memory.embedding.cosine_distance(
            query_embedding
        )

        memories = (
            db.query(Memory)
            .filter(
                Memory.patient_id == patient_id,
                Memory.embedding.is_not(None),
            )
            .order_by(distance)
            .limit(5)
            .all()
        )

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Memory search failed. Please try again.",
        )

    return [
        {
            "id": memory.id,
            "category": memory.category,
            "title": memory.title,
            "content": memory.content,
        }
        for memory in memories
    ]
