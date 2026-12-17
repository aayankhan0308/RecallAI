from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from .database import engine
from .routers.memories import router as memories_router
from .routers.chat import router as chat_router
from .services.gemini import generate_response

from .routers.reminders import router as reminders_router

from .routers.faces import router as faces_router

app = FastAPI(
    title="RecallAI API",
    description="Assistive memory companion backend",
    version="0.1.0",
)

app.include_router(faces_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(memories_router)
app.include_router(chat_router)

app.include_router(reminders_router)


@app.get("/")
def root():
    return {
        "message": "RecallAI API is running",
        "status": "ok",
    }


@app.get("/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
        }

    except Exception as error:
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(error),
        }


@app.get("/api/gemini/test")
def gemini_test():
    try:
        answer = generate_response(
            "You are RecallAI, an assistive memory companion. "
            "Reply with exactly: Gemini connection successful."
        )

        return {
            "status": "success",
            "response": answer,
        }

    except Exception as error:
        return {
            "status": "error",
            "error": str(error),
        }