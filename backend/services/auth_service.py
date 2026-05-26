from flask import Blueprint, request, session, jsonify
import mysql.connector
from werkzeug.security import generate_password_hash, check_password_hash

from backend.db import get_connection, ServiceUnavailableError

auth_bp = Blueprint('auth', __name__)

_REGISTER_FIELDS = ['username', 'email', 'contactNo', 'password']
_LOGIN_FIELDS = ['email', 'password']


@auth_bp.route('/auth/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}

    for field in _REGISTER_FIELDS:
        if not data.get(field):
            return jsonify({"error": f"Missing required field: {field}"}), 400

    username = data['username']
    email = data['email']
    contact_no = data['contactNo']
    password_hash = generate_password_hash(data['password'])

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT id FROM Users WHERE email = %s", (email,))
        if cursor.fetchone():
            return jsonify({"error": "Email already registered"}), 409

        cursor.execute(
            "INSERT INTO Users (username, email, contactNo, password_hash) VALUES (%s, %s, %s, %s)",
            (username, email, contact_no, password_hash),
        )
        conn.commit()
        new_id = cursor.lastrowid
        return jsonify({"id": new_id, "username": username}), 201

    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@auth_bp.route('/auth/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or {}

    for field in _LOGIN_FIELDS:
        if not data.get(field):
            return jsonify({"error": f"Missing required field: {field}"}), 400

    email = data['email']
    password = data['password']

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT id, username, password_hash, userType FROM Users WHERE email = %s",
            (email,),
        )
        user = cursor.fetchone()

        if not user or not check_password_hash(user['password_hash'], password):
            return jsonify({"error": "Invalid credentials"}), 401

        session['user_id'] = user['id']
        session['userType'] = user['userType']

        return jsonify({
            "id": user['id'],
            "username": user['username'],
            "userType": user['userType'],
        }), 200

    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()


@auth_bp.route('/auth/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"}), 200


@auth_bp.route('/auth/me', methods=['GET'])
def me():
    user_id = session.get('user_id')
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT id, username, userType, email, contactNo, created_at FROM Users WHERE id = %s",
            (user_id,),
        )
        user = cursor.fetchone()

        if not user:
            session.clear()
            return jsonify({"error": "Authentication required"}), 401

        return jsonify({
            "id":         user['id'],
            "username":   user['username'],
            "userType":   user['userType'],
            "email":      user['email'],
            "contactNo":  user['contactNo'],
            "created_at": user['created_at'],
        }), 200

    except ServiceUnavailableError:
        return jsonify({"error": "Service temporarily unavailable"}), 503
    except mysql.connector.Error:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()
