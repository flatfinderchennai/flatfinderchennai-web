import logging

from flask import Blueprint, request, jsonify
import mysql.connector

from backend.db import get_connection, ServiceUnavailableError
from backend.decorators import require_role

logger = logging.getLogger(__name__)

flat_bp = Blueprint('flat', __name__)

_VALID_STATUSES = ['Available', 'Fast Filling', 'Occupied']
_POST_REQUIRED_FIELDS = ['flat_name', 'location', 'price', 'total_rooms', 'available_rooms', 'status']


@flat_bp.route('/flats', methods=['GET'])
def get_flats():
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, flat_name, location, price, available_rooms, status, image_url, "
            "distance_from_srm, whatsapp_number FROM Flats"
        )
        flats = cursor.fetchall()
        return jsonify(flats), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@flat_bp.route('/flats/<int:flat_id>', methods=['GET'])
def get_flat(flat_id):
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, flat_name, location, facilities, price, total_rooms, available_rooms, "
            "status, image_url, distance_from_srm, whatsapp_number, created_at FROM Flats WHERE id = %s",
            (flat_id,),
        )
        flat = cursor.fetchone()
        if not flat:
            return jsonify({"error": "Flat not found"}), 404
        return jsonify(flat), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@flat_bp.route('/flats', methods=['POST'])
@require_role('admin')
def create_flat():
    data = request.get_json(silent=True) or {}

    for field in _POST_REQUIRED_FIELDS:
        if not data.get(field) and data.get(field) != 0:
            return jsonify({"error": f"Missing required field: {field}"}), 400

    status = data['status']
    if status not in _VALID_STATUSES:
        return jsonify({"error": "Invalid status value"}), 400

    flat_name = data['flat_name']
    location = data['location']
    facilities = data.get('facilities')
    price = data['price']
    total_rooms = data['total_rooms']
    available_rooms = data['available_rooms']
    image_url = data.get('image_url')
    distance_from_srm = data.get('distance_from_srm')  # optional float, may be None
    whatsapp_number = data.get('whatsapp_number') or None  # optional, may be None

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO Flats (flat_name, location, facilities, price, total_rooms, "
            "available_rooms, status, image_url, distance_from_srm, whatsapp_number) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (flat_name, location, facilities, price, total_rooms, available_rooms,
             status, image_url, distance_from_srm, whatsapp_number),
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


@flat_bp.route('/flats/<int:flat_id>', methods=['PUT'])
@require_role('admin')
def update_flat(flat_id):
    data = request.get_json(silent=True) or {}

    if 'status' in data and data['status'] not in _VALID_STATUSES:
        return jsonify({"error": "Invalid status value"}), 400

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT id FROM Flats WHERE id = %s", (flat_id,))
        if not cursor.fetchone():
            return jsonify({"error": "Flat not found"}), 404

        updatable_fields = ['flat_name', 'location', 'facilities', 'price',
                            'total_rooms', 'available_rooms', 'status', 'image_url',
                            'distance_from_srm', 'whatsapp_number']
        updates = {k: v for k, v in data.items() if k in updatable_fields}

        if updates:
            set_clause = ', '.join(f"{col} = %s" for col in updates)
            values = list(updates.values()) + [flat_id]
            cursor.execute(f"UPDATE Flats SET {set_clause} WHERE id = %s", values)
            conn.commit()

        return jsonify({"message": "Flat updated"}), 200
    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@flat_bp.route('/flats/<int:flat_id>', methods=['DELETE'])
@require_role('admin')
def delete_flat(flat_id):
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT id, flat_name FROM Flats WHERE id = %s", (flat_id,))
        flat = cursor.fetchone()
        if not flat:
            return jsonify({"error": "Flat not found"}), 404

        # Explicitly delete child rows first so the DELETE works regardless of
        # whether ON DELETE CASCADE has been applied to the live DB schema.
        # When CASCADE is active these are no-ops; when it isn't they prevent
        # the errno-1451 FK violation that was causing the 409/500 responses.
        cursor.execute("DELETE FROM InterestRequests WHERE flat_id = %s", (flat_id,))
        logger.info("Deleted %d InterestRequests for flat %s", cursor.rowcount, flat_id)

        cursor.execute("DELETE FROM Feedback WHERE flat_id = %s", (flat_id,))
        logger.info("Deleted %d Feedback rows for flat %s", cursor.rowcount, flat_id)

        cursor.execute("DELETE FROM LeaveRequests WHERE flat_id = %s", (flat_id,))
        logger.info("Deleted %d LeaveRequests for flat %s", cursor.rowcount, flat_id)

        cursor.execute("DELETE FROM Flats WHERE id = %s", (flat_id,))
        conn.commit()

        logger.info("Flat %s ('%s') deleted successfully", flat_id, flat.get("flat_name"))
        return jsonify({"message": "Flat deleted"}), 200

    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error as exc:
        if conn:
            conn.rollback()
        logger.error("DB error deleting flat %s: %s", flat_id, exc)
        return jsonify({"error": "Database error", "detail": str(exc)}), 500
    finally:
        if conn:
            conn.close()
