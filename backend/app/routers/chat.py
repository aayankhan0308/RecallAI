from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Memory
from ..services.embeddings import generate_embedding
from ..services.gemini import generate_response


router = APIRouter(
    prefix="/api/chat",
    tags=["RecallAI Chat"],
)


class ChatRequest(BaseModel):
    patient_id: int
    question: str


@router.post("/ask")
def ask_recallai(
    request: ChatRequest,
    db: Session = Depends(get_db),
):
    # 1. Convert the user's question into an embedding
    query_embedding = generate_embedding(request.question)

    # 2. Search the patient's memories using pgvector
    distance = Memory.embedding.cosine_distance(query_embedding)

    memories = (
        db.query(Memory)
        .filter(
            Memory.patient_id == request.patient_id,
            Memory.embedding.is_not(None),
        )
        .order_by(distance)
        .limit(5)
        .all()
    )

    # 3. Build grounded context
    if memories:
        context = "\n\n".join(
            [
                f"Category: {memory.category}\n"
                f"Memory: {memory.content}"
                for memory in memories
            ]
        )
    else:
        context = "No relevant memories were found."

    # 4. Give Gemini strict instructions
    prompt = f"""
You are RecallAI, an assistive memory companion.

Your job is to help the patient recall information using the
patient's Memory Bank.

IMPORTANT RULES:
- Answer using the provided Memory Bank context.
- Do not invent personal facts.
- Do not assume information that is not present in the context.
- If the answer cannot be found in the context, clearly say that
  you don't have that information in the patient's Memory Bank.
- Keep responses warm, simple, calm, and easy to understand.
- Do not provide medical diagnosis or medical treatment advice.
- Do not change medication doses or schedules.
- Do not claim certainty beyond the information provided.

PATIENT MEMORY BANK:
{context}

PATIENT QUESTION:
{request.question}

Give a short, natural answer suitable for the patient.
"""

    # 5. Generate the grounded response
    answer = generate_response(prompt)

    return {
        "question": request.question,
        "answer": answer,
        "retrieved_memories": [
            {
                "id": memory.id,
                "category": memory.category,
                "title": memory.title,
                "content": memory.content,
            }
            for memory in memories
        ],
    }