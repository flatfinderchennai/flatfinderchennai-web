"""
backend/config.py — Centralised configuration for Flat Finder Chennai.

All values are read from environment variables.  When running locally,
python-dotenv loads them automatically from the .env file in the project root.

Priority order (highest → lowest):
  1. Real environment variables (set by the OS / deployment platform)
  2. Values in the .env file
  3. Fallback defaults defined here (safe for development only)
"""

import os
from pathlib import Path

from dotenv import load_dotenv

# ── Load .env ─────────────────────────────────────────────────────────────────
# Walk up from this file (backend/config.py) to find the project root .env.
# This works regardless of the current working directory when Flask is started.
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(_PROJECT_ROOT / '.env')

# ── Database ──────────────────────────────────────────────────────────────────
DB_HOST      = os.getenv('DB_HOST', 'localhost')
DB_PORT      = int(os.getenv('DB_PORT', '3306'))
DB_USER      = os.getenv('DB_USER', 'root')
DB_PASSWORD  = os.getenv('DB_PASSWORD', '')
DB_NAME      = os.getenv('DB_NAME', 'flat_pg_finder')
DB_POOL_SIZE = int(os.getenv('DB_POOL_SIZE', '10'))
DB_SSL       = os.getenv('DB_SSL', 'false')

# ── Flask ─────────────────────────────────────────────────────────────────────
SECRET_KEY   = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')
FLASK_ENV    = os.getenv('FLASK_ENV', 'development')
FLASK_DEBUG  = os.getenv('FLASK_DEBUG', 'True').lower() in ('true', '1', 'yes')

# ── Server ────────────────────────────────────────────────────────────────────
FLASK_HOST   = os.getenv('FLASK_HOST', '127.0.0.1')
FLASK_PORT   = int(os.getenv('FLASK_PORT', '5000'))

# ── Analytics ─────────────────────────────────────────────────────────────────
GOOGLE_ANALYTICS_ID = os.getenv('GOOGLE_ANALYTICS_ID', '')

def configure_cloudinary() -> None:
    """Configure the Cloudinary SDK from environment variables."""
    import cloudinary

    cloudinary.config(
        cloud_name=os.environ.get('CLOUDINARY_CLOUD_NAME'),
        api_key=os.environ.get('CLOUDINARY_API_KEY'),
        api_secret=os.environ.get('CLOUDINARY_API_SECRET'),
        secure=True,
    )


def get_db_config() -> dict:
    """Return a dict suitable for passing to MySQLConnectionPool."""
    return {
        'host':     DB_HOST,
        'port':     DB_PORT,
        'user':     DB_USER,
        'password': DB_PASSWORD,
        'database': DB_NAME,
    }
