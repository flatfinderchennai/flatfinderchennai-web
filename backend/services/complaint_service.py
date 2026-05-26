from flask import Blueprint, request, jsonify
import mysql.connector

from backend.db import get_connection, ServiceUnavailableError
from backend.decorators import login_required

complaint_bp = Blueprint('complaints', __name__)

_REQUIRED_FIELDS = ['sender', 'recipient', 'complain', 'description']


@complaint_bp.route('/complaints', methods=['POST'])
@login_required
def submit_complaint():
    data = request.get_json(silent=True) or {}

    for field in _REQUIRED_FIELDS:
        if not data.get(field) or (isinstance(data.get(field), str) and not data[field].strip()):
            return jsonify({"error": f"Missing required field: {field}"}), 400

    sender = data['sender']
    recipient = data['recipient']
    complain = data['complain']
    description = data['description']

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO Complaints (sender, recipient, complain, description) "
            "VALUES (%s, %s, %s, %s)",
            (sender, recipient, complain, description),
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
