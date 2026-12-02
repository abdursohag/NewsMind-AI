import os
import sqlite3
import feedparser
from pathlib import Path
from bs4 import BeautifulSoup
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Project configuration
BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "newsmind.db"

app = FastAPI(
    title="NewsMind AI",
    description="Global AI News Platform",
    version="0.1.0"
)

# Allow frontend connection
frontend_url = os.getenv("FRONTEND_URL", "").strip()
allowed_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# News RSS sources
SOURCES = [
    {
        "name": "BBC World",
        "url": "https://feeds.bbci.co.uk/news/world/rss.xml",
        "category": "World"
    },
    {
        "name": "Al Jazeera",
        "url": "https://www.aljazeera.com/xml/rss/all.xml",
        "category": "World"
    },
    {
        "name": "The Guardian",
        "url": "https://www.theguardian.com/world/rss",
        "category": "World"
    },
    {
        "name": "BBC Technology",
        "url": "https://feeds.bbci.co.uk/news/technology/rss.xml",
        "category": "Technology"
    },
    {
        "name": "TechCrunch",
        "url": "https://techcrunch.com/feed/",
        "category": "Technology"
    },
    {
        "name": "The Verge",
        "url": "https://www.theverge.com/rss/index.xml",
        "category": "Technology"
    },
]


# Database connection
def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


# Create database
def initialize_database():
    with get_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS articles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                link TEXT UNIQUE NOT NULL,
                source TEXT NOT NULL,
                category TEXT,
                summary TEXT,
                published TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


# Remove HTML tags
def clean_html(content):
    return BeautifulSoup(
        content or "",
        "html.parser"
    ).get_text(" ", strip=True)


@app.on_event("startup")
def startup():
    initialize_database()


# API health check
@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "project": "NewsMind AI"
    }


# Show news sources
@app.get("/api/sources")
def get_sources():
    return {
        "total": len(SOURCES),
        "sources": SOURCES
    }


# Collect news
@app.post("/api/refresh")
def refresh_news():
    added = 0
    errors = []

    with get_connection() as conn:

        for source in SOURCES:

            try:
                feed = feedparser.parse(source["url"])

                if feed.bozo and not feed.entries:
                    errors.append(source["name"])
                    continue

                for entry in feed.entries:

                    title = clean_html(
                        entry.get("title", "")
                    )

                    link = entry.get("link", "")

                    if not title or not link:
                        continue

                    summary = clean_html(
                        entry.get("summary", "")
                    )[:2000]

                    published = (
                        entry.get("published")
                        or entry.get("updated")
                        or ""
                    )

                    cursor = conn.execute("""
                        INSERT OR IGNORE INTO articles
                        (title, link, source, category, summary, published)
                        VALUES (?, ?, ?, ?, ?, ?)
                    """, (
                        title,
                        link,
                        source["name"],
                        source["category"],
                        summary,
                        published
                    ))

                    added += cursor.rowcount

            except Exception:
                errors.append(source["name"])

        conn.commit()

    return {
        "message": "Collection completed",
        "new_articles": added,
        "failed_sources": errors
    }


# Get collected news
@app.get("/api/news")
def get_news(limit: int = 50):

    limit = max(1, min(limit, 100))

    with get_connection() as conn:

        rows = conn.execute("""
            SELECT *
            FROM articles
            ORDER BY
                CASE WHEN published = '' THEN 1 ELSE 0 END,
                published DESC,
                id DESC
            LIMIT ?
        """, (limit,)).fetchall()

    return {
        "total": len(rows),
        "articles": [dict(row) for row in rows]
    }