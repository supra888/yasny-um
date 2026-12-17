from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import List, Optional
import sqlite3
import json
import os
from datetime import date, datetime

app = FastAPI(title="Brain Trainer PWA API", version="1.0.0")

DB_FILE = "brain_trainer.db"
QUESTS_FILE = "quests.json"

# --- Инициализация базы данных SQLite ---
def init_db():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    
    # Таблица пользователей (профилей)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            device_id TEXT PRIMARY KEY,
            streak_days INTEGER DEFAULT 0,
            last_played_date TEXT DEFAULT NULL,
            diff_cards INTEGER DEFAULT 2,
            diff_math INTEGER DEFAULT 2,
            diff_quests INTEGER DEFAULT 2
        )
    """)
    
    # Таблица логов сыгранных раундов
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS game_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_id TEXT,
            game_type TEXT,
            difficulty INTEGER,
            errors INTEGER,
            duration_sec REAL,
            score INTEGER,
            played_at TEXT,
            FOREIGN KEY (device_id) REFERENCES users (device_id)
        )
    """)
    
    conn.commit()
    conn.close()

init_db()

# --- Pydantic модели запросов ---
class GameLogItem(BaseModel):
    game_type: str
    difficulty: int
    errors: int
    duration_sec: float
    score: int
    played_at: Optional[str] = None

class SyncRequest(BaseModel):
    device_id: str
    streak_days: int
    last_played_date: Optional[str] = None
    diff_cards: int
    diff_math: int
    diff_quests: int
    logs: List[GameLogItem] = []

# --- Эндпоинты API ---

@app.get("/api/quests")
def get_quests():
    """Возвращает список всех текстовых квестов из файла quests.json"""
    if not os.path.exists(QUESTS_FILE):
        raise HTTPException(status_code=404, detail="Quests file not found")
    with open(QUESTS_FILE, "r", encoding="utf-8") as f:
        quests_data = json.load(f)
    return quests_data

@app.post("/api/sync")
def sync_progress(data: SyncRequest):
    """Синхронизирует состояние игрока, сохраняет новые логи и возвращает актуальный профиль"""
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    
    today_str = date.today().isoformat()
    
    # Проверяем, существует ли пользователь
    cursor.execute("SELECT device_id, streak_days, last_played_date FROM users WHERE device_id = ?", (data.device_id,))
    user = cursor.fetchone()
    
    if not user:
        # Создаем нового пользователя
        cursor.execute("""
            INSERT INTO users (device_id, streak_days, last_played_date, diff_cards, diff_math, diff_quests)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (data.device_id, data.streak_days, data.last_played_date or today_str, data.diff_cards, data.diff_math, data.diff_quests))
    else:
        # Обновляем существующего пользователя
        cursor.execute("""
            UPDATE users 
            SET streak_days = ?, last_played_date = ?, diff_cards = ?, diff_math = ?, diff_quests = ?
            WHERE device_id = ?
        """, (data.streak_days, data.last_played_date, data.diff_cards, data.diff_math, data.diff_quests, data.device_id))
        
    # Сохраняем новые логи игр
    for log in data.logs:
        cursor.execute("""
            INSERT INTO game_logs (device_id, game_type, difficulty, errors, duration_sec, score, played_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            data.device_id,
            log.game_type,
            log.difficulty,
            log.errors,
            log.duration_sec,
            log.score,
            log.played_at or datetime.now().isoformat()
        ))
        
    conn.commit()
    
    # Читаем актуальное состояние из базы
    cursor.execute("SELECT device_id, streak_days, last_played_date, diff_cards, diff_math, diff_quests FROM users WHERE device_id = ?", (data.device_id,))
    updated_user = cursor.fetchone()
    conn.close()
    
    return {
        "status": "success",
        "profile": {
            "device_id": updated_user[0],
            "streak_days": updated_user[1],
            "last_played_date": updated_user[2],
            "diff_cards": updated_user[3],
            "diff_math": updated_user[4],
            "diff_quests": updated_user[5]
        }
    }

# --- Раздача статики (Фронтенд PWA) ---
# Создадим папку static, если ее еще нет
os.makedirs("static", exist_ok=True)

@app.get("/")
def serve_index():
    index_path = "static/index.html"
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Backend is running! Please add frontend files to the 'static/' folder."}

@app.get("/sw.js", include_in_schema=False)
def serve_service_worker():
    return FileResponse(
        "static/sw.js",
        media_type="application/javascript",
        headers={"Service-Worker-Allowed": "/"}
    )

# Подключаем папку статики (для стилей, скриптов, иконок и майнфеста)
app.mount("/static", StaticFiles(directory="static"), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
