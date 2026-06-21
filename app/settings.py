import os
import pathlib

from dotenv import load_dotenv

load_dotenv()

BASE_DIR = pathlib.Path(__file__).resolve().parent.parent

HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

STATIC_DIR = os.getenv("STATIC_DIR", "static")
STATIC_PATH = BASE_DIR / STATIC_DIR

MEDIA_DIR = os.getenv("MEDIA_DIR", "images")
MEDIA_PATH = BASE_DIR / MEDIA_DIR

LOGDIR = os.getenv("LOGDIR", "logs")
LOG_PATH = BASE_DIR / LOGDIR
LOG_FILE = LOG_PATH / "app.log"

IMAGE_EXTENSIONS = ("jpg", "jpeg", "png", "gif")

PILLOW_FORMAT_BY_EXT = {
    "jpg": "JPEG",
    "jpeg": "JPEG",
    "png": "PNG",
    "gif": "GIF",
}

MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "5"))
MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024

MAX_REQUEST_SIZE = MAX_FILE_SIZE + 1024 * 64

MEDIA_PATH.mkdir(parents=True, exist_ok=True)
LOG_PATH.mkdir(parents=True, exist_ok=True)
