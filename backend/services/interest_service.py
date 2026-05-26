from flask import Blueprint, request, jsonify, session
import logging
import mysql.connector

from backend.db import get_connection, ServiceUnavailableError
from backend.decorators import login_required, require_role

interest_bp = Blueprint('interest', __name__)
logger = logging.getLogger(__name__)

_REQUIRED_FIELDS = ['flat_id', 'name', 'contact']


@interest_bp.route('/interest/check', methods=['GET'])
@login_required
def check_interest():
    """
    GET /interest/check?flat_id=<id>
    Returns { "interested": true/false } for the current session user.
    Used by the frontend on page load to decide whether to show the button.
    """
    flat_id = request.args.get('flat_id', type=int)
    if not flat_id:
        return jsonify({"error": "flat_id query parameter is required"}), 400

    user_id = session['user_id']
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id FROM InterestRequests WHERE user_id = %s AND flat_id = %s LIMIT 1",
            (user_id, flat_id),
        )
        row = cursor.fetchone()
        return jsonify({"interested": row is not None}), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error as exc:
        logger.error("DB error checking interest for user %s flat %s: %s", user_id, flat_id, exc)
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@interest_bp.route('/interest', methods=['POST'])
@login_required
def submit_interest():
    data = request.get_json(silent=True) or {}

    for field in _REQUIRED_FIELDS:
        if not data.get(field):
            return jsonify({"error": f"Missing required field: {field}"}), 400

    flat_id = data['flat_id']
    name = data['name']
    contact = data['contact']
    user_id = session['user_id']

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        # Duplicate guard — check before inserting
        cursor.execute(
            "SELECT id FROM InterestRequests WHERE user_id = %s AND flat_id = %s LIMIT 1",
            (user_id, flat_id),
        )
        if cursor.fetchone():
            return jsonify({"error": "Already submitted", "already_interested": True}), 409

        cursor.execute(
            "INSERT INTO InterestRequests (user_id, flat_id, name, contact, status) "
            "VALUES (%s, %s, %s, %s, 'Pending')",
            (user_id, flat_id, name, contact),
        )
        conn.commit()
        new_id = cursor.lastrowid
        logger.info("Interest submitted: user %s → flat %s (id %s)", user_id, flat_id, new_id)
        return jsonify({"id": new_id, "status": "Pending"}), 201
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error as exc:
        if conn:
            conn.rollback()
        logger.error("DB error submitting interest user %s flat %s: %s", user_id, flat_id, exc)
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@interest_bp.route('/interest', methods=['GET'])
@require_role('admin')
def get_interest_requests():
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT ir.id, ir.name, ir.contact, f.flat_name, ir.request_date, ir.status "
            "FROM InterestRequests ir "
            "JOIN Flats f ON ir.flat_id = f.id "
            "ORDER BY ir.request_date DESC"
        )
        requests = cursor.fetchall()
        return jsonify(requests), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@interest_bp.route('/interest/<int:request_id>', methods=['PUT'])
@require_role('admin')
def update_interest_status(request_id):
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "UPDATE InterestRequests SET status = 'Contacted' WHERE id = %s",
            (request_id,),
        )
        conn.commit()
        return jsonify({"message": "Status updated"}), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()
