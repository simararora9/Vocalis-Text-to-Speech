# Vocalis — Text-to-Speech Application

![Vocalis Text-to-Speech Application](screenshot.png)

A full-stack multilingual text-to-speech web application built with React, Flask, Edge-TTS and SQLite.

## Live Demo
## Project Demo Video

[▶ Watch Vocalis – Text-to-Speech Demo](Vocalis-Demo.mp4)

Try the application here: [Open Vocalis](https://vocalis-frontend-hgqw.onrender.com)
## Features
- Convert typed text into MP3 speech.
- Browse available online voices and select a voice.
- Adjust speaking rate and pitch.
- Play and download generated audio.
- Store recent conversions in SQLite.
- Delete items from speech history.
- Responsive interface and input validation.

## Technology
- Frontend: React + Vite + CSS
- Backend: Python + Flask
- Speech engine: Edge-TTS (online service; no API key)
- Database: SQLite

## Requirements
- macOS
- Python 3.10 or newer
- Node.js 20.19+ or 22.12+
- Internet connection for Edge-TTS voice listing and speech generation

## Run locally

### 1. Backend
Open Terminal:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

The API runs at http://localhost:5000.

### 2. Frontend
Open a second Terminal window:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

## API endpoints
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check backend status |
| GET | `/api/voices` | List available voices |
| POST | `/api/tts` | Generate an MP3 |
| GET | `/api/history` | Retrieve recent conversions |
| DELETE | `/api/history/<id>` | Delete a history item |
| GET | `/audio/<filename>` | Play generated audio |

### Example POST body
```json
{
  "text": "Hello from Vocalis",
  "voice": "en-US-AriaNeural",
  "rate": 0,
  "pitch": 0
}
```

## Notes
- Edge-TTS uses an online service. Availability and voice catalogue may change.
- Generated audio and SQLite history are stored locally under `backend/`; they are excluded from Git.
- Do not commit API credentials, virtual environments, generated audio, or local database files.
- This starter project is intended for local development. Before public deployment, configure production CORS, authentication/rate limiting, secure file storage, and HTTPS.

## License
Add a license if you plan to distribute the project publicly.
