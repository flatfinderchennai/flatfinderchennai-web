from flask import Blueprint, request, jsonify, session
import mysql.connector

from backend.db import get_connection, ServiceUnavailableError
from backend.decorators import login_required, require_role

feedback_bp = Blueprint('feedback', __name__)

_REQUIRED_FIELDS = ['flat_id', 'userName', 'ratings', 'feedback_text']


@feedback_bp.route('/feedback', methods=['POST'])
@login_required
def submit_feedback():
    data = request.get_json(silent=True) or {}

    for field in _REQUIRED_FIELDS:
        if data.get(field) is None or (isinstance(data.get(field), str) and not data[field].strip()):
            return jsonify({"error": f"Missing required field: {field}"}), 400

    flat_id = data['flat_id']
    user_name = data['userName']
    ratings = data['ratings']
    feedback_text = data['feedback_text']
    user_id = session['user_id']

    # Validate ratings is an integer in [1, 5]
    if not isinstance(ratings, int) or isinstance(ratings, bool) or not (1 <= ratings <= 5):
        return jsonify({"error": "Ratings must be between 1 and 5"}), 400

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO Feedback (flat_id, user_id, userName, ratings, feedback_text) "
            "VALUES (%s, %s, %s, %s, %s)",
            (flat_id, user_id, user_name, ratings, feedback_text),
        )
        conn.commit()
        new_id = cursor.lastrowid
        return jsonify({"id": new_id}), 201
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@feedback_bp.route('/feedback/flagged', methods=['GET'])
@require_role('admin')
def get_flagged_feedback():
    """Return all flagged feedback rows joined with flat_name. Admin only."""
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT fb.id, f.flat_name, fb.userName, fb.ratings, fb.feedback_text, fb.created_at "
            "FROM Feedback fb "
            "JOIN Flats f ON fb.flat_id = f.id "
            "WHERE fb.is_flagged = 1 "
            "ORDER BY fb.created_at DESC"
        )
        rows = cursor.fetchall()
        return jsonify(rows), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@feedback_bp.route('/feedback/<int:flat_id>', methods=['GET'])
def get_feedback(flat_id):
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, userName, ratings, feedback_text, created_at, is_flagged "
            "FROM Feedback WHERE flat_id = %s ORDER BY created_at DESC",
            (flat_id,),
        )
        feedback_list = cursor.fetchall()
        return jsonify(feedback_list), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@feedback_bp.route('/feedback/<int:feedback_id>/flag', methods=['PUT'])
def flag_feedback(feedback_id):
    """Set is_flagged = 1 for a feedback row. No auth required."""
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT id FROM Feedback WHERE id = %s", (feedback_id,))
        if not cursor.fetchone():
            return jsonify({"error": "Feedback not found"}), 404

        cursor.execute(
            "UPDATE Feedback SET is_flagged = 1 WHERE id = %s",
            (feedback_id,),
        )
        conn.commit()
        return jsonify({"message": "Review flagged"}), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@feedback_bp.route('/feedback/<int:feedback_id>', methods=['DELETE'])
@require_role('admin')
def delete_feedback(feedback_id):
    """Delete a feedback row. Admin only."""
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT id FROM Feedback WHERE id = %s", (feedback_id,))
        if not cursor.fetchone():
            return jsonify({"error": "Feedback not found"}), 404

        cursor.execute("DELETE FROM Feedback WHERE id = %s", (feedback_id,))
        conn.commit()
        return jsonify({"message": "Review deleted"}), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()
