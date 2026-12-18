"""Settings read from environment variables."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("DATA_DIR", BASE_DIR / "data"))
DB_PATH = DATA_DIR / "app.db"
UPLOAD_DIR = DATA_DIR / "uploads"
STATIC_DIR = BASE_DIR / "static"

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:8b")
OLLAMA_NUM_CTX = int(os.getenv("OLLAMA_NUM_CTX", "8192"))
OLLAMA_TEMPERATURE = float(os.getenv("OLLAMA_TEMPERATURE", "0.3"))
OLLAMA_KEEP_ALIVE = os.getenv("OLLAMA_KEEP_ALIVE", "30m")
OLLAMA_TIMEOUT = float(os.getenv("OLLAMA_TIMEOUT", "600"))

# Experiment mode: keep only the N most important topics per pack (0 = no cap).
MAX_TOPICS = int(os.getenv("MAX_TOPICS", "3"))

SHOW_LINK_REASON_TO_RATERS = os.getenv("SHOW_LINK_REASON_TO_RATERS", "false").lower() == "true"

# Hypothesis thresholds: set BEFORE rating starts.
THRESHOLDS = {
    "relevant_both_min": float(os.getenv("TH_RELEVANT_MIN", "70")),
    "recall_min": float(os.getenv("TH_RECALL_MIN", "50")),
    "why_how_max": float(os.getenv("TH_WHY_HOW_MAX", "30")),
    "linking_max": float(os.getenv("TH_LINKING_MAX", "10")),
    "within_mean_min": float(os.getenv("TH_WITHIN_MEAN_MIN", "3.5")),
    "cross_mean_max": float(os.getenv("TH_CROSS_MEAN_MAX", "2.5")),
}
