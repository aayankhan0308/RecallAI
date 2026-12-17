# RecallAI

**An AI-Powered Personalized Memory Assistant**

RecallAI is a web-based application designed to support people experiencing memory difficulties by providing personalized memory assistance. It uses AI, face recognition, voice interaction, and a caregiver dashboard to make important personal information easier to access.

## Features

- **AI Memory Assistant:** Answers questions using personal information stored in the patient's memory bank.
- **Memory Bank:** Stores important details such as family information, daily routines, and personal events.
- **Face Recognition:** Helps identify familiar people using facial recognition.
- **Voice Interaction:** Supports voice input and spoken AI responses.
- **Medication Reminders:** Allows users to view reminders and track medication completion.
- **Caregiver Dashboard:** Provides access to patient information, medication status, and interaction history.
- **Interaction Records:** Maintains records of recent interactions and activities.

## Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- Tailwind CSS

### Backend
- Python
- FastAPI
- SQLAlchemy

### Database and AI
- PostgreSQL
- pgvector
- Gemini API
- Retrieval-Augmented Generation (RAG)
- OpenCV

## Project Structure

```text
RecallAI/
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   ├── services/
│   │   ├── database.py
│   │   ├── main.py
│   │   └── models.py
│   └── models/
│       └── facial_recognition/
├── frontend/
│   ├── public/
│   └── src/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Setup Instructions

### 1. Clone the repository

```bash
git clone https://github.com/souravtiwari005/RecallAI.git
cd RecallAI
```

### 2. Backend setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure your environment variables using the provided `.env.example` file.

Start the backend:

```bash
python -m uvicorn app.main:app --reload
```

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Environment Variables

Configure the required API key and database connection in your backend environment file. Refer to `.env.example` for the required variable names.

**Never commit your actual `.env` file or API keys.**

## Important Note

RecallAI is an academic prototype developed for educational purposes. It is not a replacement for professional medical care or clinically validated diagnosis.

## Contributors

- Aayan Khan
- Sourav Kumar Tiwari


---

Developed as a B.Tech academic project, 2026–2027.