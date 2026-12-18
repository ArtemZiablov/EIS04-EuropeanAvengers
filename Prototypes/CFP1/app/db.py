"""SQLite connection and schema."""
import sqlite3

from app import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS packs(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  status TEXT DEFAULT 'processing', error TEXT, model TEXT, prompt_version TEXT, num_ctx INTEGER,
  max_topics INTEGER);
CREATE TABLE IF NOT EXISTS files(
  id INTEGER PRIMARY KEY, pack_id INTEGER NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
  filename TEXT, kind TEXT);
CREATE TABLE IF NOT EXISTS chapters(
  id INTEGER PRIMARY KEY, pack_id INTEGER NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
  file_id INTEGER REFERENCES files(id) ON DELETE CASCADE, title TEXT, order_idx INTEGER);
CREATE TABLE IF NOT EXISTS units(
  id INTEGER PRIMARY KEY, chapter_id INTEGER NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  ref TEXT NOT NULL, label TEXT, text TEXT);
CREATE INDEX IF NOT EXISTS idx_units_ref ON units(ref);
CREATE TABLE IF NOT EXISTS topics(
  id INTEGER PRIMARY KEY, chapter_id INTEGER NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  title TEXT, summary TEXT, unit_start TEXT, unit_end TEXT, order_idx INTEGER,
  selected INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS questions(
  id INTEGER PRIMARY KEY, topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  text TEXT, llm_type TEXT, order_idx INTEGER);
CREATE TABLE IF NOT EXISTS links(
  id INTEGER PRIMARY KEY, pack_id INTEGER NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
  source_topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  target_topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  reason TEXT, scope TEXT);
CREATE TABLE IF NOT EXISTS raters(
  id INTEGER PRIMARY KEY, pack_id INTEGER NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
  name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS question_ratings(
  rater_id INTEGER NOT NULL REFERENCES raters(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  relevant INTEGER, exam_like INTEGER, answerable INTEGER, rater_type TEXT, updated_at TEXT,
  PRIMARY KEY(rater_id, question_id));
CREATE TABLE IF NOT EXISTS link_ratings(
  rater_id INTEGER NOT NULL REFERENCES raters(id) ON DELETE CASCADE,
  link_id INTEGER NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  score INTEGER, updated_at TEXT,
  PRIMARY KEY(rater_id, link_id));
CREATE TABLE IF NOT EXISTS progress(
  pack_id INTEGER PRIMARY KEY REFERENCES packs(id) ON DELETE CASCADE,
  step TEXT, done INTEGER DEFAULT 0, total INTEGER DEFAULT 0, message TEXT);
"""


def connect() -> sqlite3.Connection:
    config.DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(config.DB_PATH, check_same_thread=False, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


MIGRATIONS = [  # (table, column, definition): added to databases created before the column existed
    ("topics", "selected", "INTEGER DEFAULT 1"),
    ("packs", "max_topics", "INTEGER"),
]


def _migrate(conn: sqlite3.Connection) -> None:
    for table, column, definition in MIGRATIONS:
        cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})")}
        if column not in cols:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db() -> None:
    conn = connect()
    try:
        conn.executescript(SCHEMA)
        _migrate(conn)
        conn.commit()
    finally:
        conn.close()
