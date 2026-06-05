from flask import Blueprint, request, session, jsonify
import mysql.connector

from backend.db import get_connection, ServiceUnavailableError

site_feedback_bp = Blueprint('site_feedback', __name__)


@site_feedback_bp.route('/site-feedback', methods=['POST'])
def submit_site_feedback():
    """Submit website experience feedback. No auth required."""
    data = request.get_json(silent=True) or {}

    rating = data.get('rating')
    if rating is None:
        return jsonify({"error": "rating is required"}), 400

    try:
        rating = int(rating)
    except (TypeError, ValueError):
        return jsonify({"error": "rating must be an integer between 1 and 5"}), 400

    if not (1 <= rating <= 5):
        return jsonify({"error": "rating must be between 1 and 5"}), 400

    feedback_text = (data.get('feedback_text') or '').strip() or None
    page = (data.get('page') or '').strip()[:50] or None

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO SiteFeedback (rating, feedback_text, page) VALUES (%s, %s, %s)",
            (rating, feedback_text, page),
        )
        conn.commit()
        return jsonify({"id": cursor.lastrowid}), 201

    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@site_feedback_bp.route('/site-feedback', methods=['GET'])
def list_site_feedback():
    """List all site feedback. Admin only."""
    if session.get('userType') != 'admin':
        return jsonify({"error": "Forbidden"}), 403

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, rating, feedback_text, page, created_at "
            "FROM SiteFeedback ORDER BY created_at DESC"
        )
        rows = cursor.fetchall()

        for row in rows:
            if row.get('created_at') and hasattr(row['created_at'], 'isoformat'):
                row['created_at'] = row['created_at'].isoformat()

        return jsonify(rows), 200

    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()
