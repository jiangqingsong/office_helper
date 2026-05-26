import logging
import os
from logging.handlers import RotatingFileHandler

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import BASE_DIR
from .database import engine, Base
from .routers import upload, analysis, export, auth

# File logging setup
LOG_DIR = os.path.join(BASE_DIR, "logs")
os.makedirs(LOG_DIR, exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-7s  %(name)-20s  %(message)s",
    datefmt="%H:%M:%S",
    handlers=[
        logging.StreamHandler(),
        RotatingFileHandler(
            os.path.join(LOG_DIR, "app.log"),
            maxBytes=10 * 1024 * 1024,  # 10MB
            backupCount=5,
            encoding="utf-8",
        ),
    ],
)

# Suppress noisy libs
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("watchfiles").setLevel(logging.WARNING)

logger = logging.getLogger(__name__)


def _migrate_sqlite():
    """Add missing columns for existing SQLite databases (no real ALTER support)."""
    import sqlite3

    from .config import DATABASE_URL

    if not DATABASE_URL.startswith("sqlite"):
        return
    db_path = DATABASE_URL.replace("sqlite:///", "")
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.execute("PRAGMA table_info(resumes)")
        cols = [row[1] for row in cursor.fetchall()]
        if "user_id" not in cols:
            logger.info("Migrating: adding user_id column to existing tables")
            conn.execute("ALTER TABLE resumes ADD COLUMN user_id INTEGER REFERENCES users(id)")
            conn.execute("ALTER TABLE job_descriptions ADD COLUMN user_id INTEGER REFERENCES users(id)")
            conn.execute("ALTER TABLE analyses ADD COLUMN user_id INTEGER REFERENCES users(id)")
            conn.commit()
        conn.close()
    except Exception as e:
        logger.warning("SQLite migration skipped: %s", e)


_migrate_sqlite()
Base.metadata.create_all(bind=engine)

app = FastAPI(title="超级智慧牛马助手", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(upload.router, prefix="/api", tags=["upload"])
app.include_router(analysis.router, prefix="/api", tags=["analysis"])
app.include_router(export.router, prefix="/api", tags=["export"])
app.include_router(auth.router, prefix="/api", tags=["auth"])


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


logger.info("超级智慧牛马助手 启动完成")
