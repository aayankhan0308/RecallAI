
import os

from dotenv import load_dotenv
from google import genai
from google.genai import errors

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY is not configured in the .env file.")

client = genai.Client(api_key=GEMINI_API_KEY)

GENERATION_MODEL = "gemini-3.8-flash"


def generate_response(prompt: str) -> str:
    try:
        response = client.models.generate_content(
            model=GENERATION_MODEL,
            contents=prompt,
        )

        if not response.text:
            return "I couldn't generate a response. Please try again."

        return response.text

    except errors.APIError as error:
        error_code = getattr(error, "code", None)

        if error_code in (429, 500, 502, 503, 504):
            print(f"Gemini temporary API error ({error_code}): {error}")

            return (
                "RecallAI's AI service is temporarily busy. "
                "Your saved memories are safe. Please try again shortly."
            )

        print(f"Gemini API error: {error}")
        raise
