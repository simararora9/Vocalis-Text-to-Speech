from pathlib import Path
from datetime import datetime, timezone
import asyncio
import sqlite3
import uuid

import edge_tts
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BASE_DIR / "generated_audio"
AUDIO_DIR.mkdir(exist_ok=True)
DB_PATH = BASE_DIR / "speech_history.db"
MAX_CHARS = 5000

app = Flask(__name__)
CORS(app)


# Voice IDs are supplied by the Edge TTS voice catalogue.
# These are sensible defaults; GET /api/voices fetches the current catalogue.
DEFAULT_VOICES = [
    {"ShortName": "en-US-AriaNeural", "Locale": "en-US", "Gender": "Female", "FriendlyName": "Aria (US English)"},
    {"ShortName": "en-US-GuyNeural", "Locale": "en-US", "Gender": "Male", "FriendlyName": "Guy (US English)"},
    {"ShortName": "en-IN-NeerjaNeural", "Locale": "en-IN", "Gender": "Female", "FriendlyName": "Neerja (Indian English)"},
    {"ShortName": "en-IN-PrabhatNeural", "Locale": "en-IN", "Gender": "Male", "FriendlyName": "Prabhat (Indian English)"},
    {"ShortName": "hi-IN-SwaraNeural", "Locale": "hi-IN", "Gender": "Female", "FriendlyName": "Swara (Hindi)"},
    {"ShortName": "hi-IN-MadhurNeural", "Locale": "hi-IN", "Gender": "Male", "FriendlyName": "Madhur (Hindi)"},
]

def db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def initialize_database():
    with db_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text_preview TEXT NOT NULL,
                language TEXT NOT NULL,
                voice TEXT NOT NULL,
                audio_filename TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

initialize_database()

@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "message": "Text-to-Speech API is running"})

@app.get("/api/voices")
def get_voices():
    try:
        voices = asyncio.run(edge_tts.list_voices())
        simplified = [
            {
                "id": voice["ShortName"],
                "name": voice.get("FriendlyName", voice["ShortName"]),
                "locale": voice["Locale"],
                "gender": voice["Gender"],
            }
            for voice in voices
        ]
        return jsonify({"success": True, "voices": simplified})
    except Exception:
        # Keep the app usable if the online voice catalogue is temporarily unavailable.
        fallback = [
            {"id": v["ShortName"], "name": v["FriendlyName"], "locale": v["Locale"], "gender": v["Gender"]}
            for v in DEFAULT_VOICES
        ]
        return jsonify({"success": True, "voices": fallback, "notice": "Showing fallback voices."})

@app.post("/api/tts")
def generate_speech():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    voice = (data.get("voice") or "").strip()
    rate = int(data.get("rate", 0))
    pitch = int(data.get("pitch", 0))

    if not text:
        return jsonify({"success": False, "error": "Please enter some text."}), 400
    if len(text) > MAX_CHARS:
        return jsonify({"success": False, "error": f"Text must be {MAX_CHARS} characters or fewer."}), 400
    if not voice:
        return jsonify({"success": False, "error": "Please select a voice."}), 400
    if not -50 <= rate <= 50 or not -50 <= pitch <= 50:
        return jsonify({"success": False, "error": "Rate and pitch must be between -50 and 50."}), 400

    filename = f"{uuid.uuid4().hex}.mp3"
    output_path = AUDIO_DIR / filename

    try:
        communicate = edge_tts.Communicate(
            text,
            voice,
            rate=f"{rate:+d}%",
            pitch=f"{pitch:+d}Hz",
        )
        asyncio.run(communicate.save(str(output_path)))
        created_at = datetime.now(timezone.utc).isoformat()

        with db_connection() as conn:
            cursor = conn.execute(
                """INSERT INTO history
                   (text_preview, language, voice, audio_filename, created_at)
                   VALUES (?, ?, ?, ?, ?)""",
                (text[:120], voice.split("-")[0], voice, filename, created_at),
            )
            history_id = cursor.lastrowid

        return jsonify({
            "success": True,
            "audio_url": f"http://localhost:5000/audio/{filename}",
            "filename": filename,
            "history_id": history_id,
        })
    except Exception as exc:
        output_path.unlink(missing_ok=True)
        app.logger.exception("Speech generation failed")
        return jsonify({
            "success": False,
            "error": "Speech generation failed. Check your internet connection and try again.",
            "detail": str(exc),
        }), 503

@app.get("/audio/<path:filename>")
def serve_audio(filename):
    return send_from_directory(AUDIO_DIR, filename, mimetype="audio/mpeg", as_attachment=False)

@app.get("/api/download/<path:filename>")
def download_audio(filename):
    return send_from_directory(AUDIO_DIR, filename, mimetype="audio/mpeg", as_attachment=True, download_name="vocalis-speech.mp3")

@app.get("/api/history")
def get_history():
    with db_connection() as conn:
        rows = conn.execute(
            """SELECT id, text_preview, language, voice, audio_filename, created_at
               FROM history ORDER BY id DESC LIMIT 30"""
        ).fetchall()
    return jsonify({
        "success": True,
        "history": [
            {
                **dict(row),
                "audio_url": f"http://localhost:5000/audio/{row['audio_filename']}",
            }
            for row in rows
        ],
    })

@app.delete("/api/history/<int:history_id>")
def delete_history(history_id):
    with db_connection() as conn:
        row = conn.execute(
            "SELECT audio_filename FROM history WHERE id = ?", (history_id,)
        ).fetchone()
        if row is None:
            return jsonify({"success": False, "error": "History item not found."}), 404
        conn.execute("DELETE FROM history WHERE id = ?", (history_id,))
    (AUDIO_DIR / row["audio_filename"]).unlink(missing_ok=True)
    return jsonify({"success": True})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
