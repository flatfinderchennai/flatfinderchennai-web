import functools
from flask import session, jsonify


def login_required(f):
    """Return 401 JSON when session has no user_id."""
    @functools.wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('user_id'):
            return jsonify({"error": "Authentication required"}), 401
        return f(*args, **kwargs)
    return decorated_function


def require_role(role: str):
    """Return 401 if not logged in, or 403 JSON when session user's userType != role."""
    def decorator(f):
        @functools.wraps(f)
        def decorated_function(*args, **kwargs):
            if not session.get('user_id'):
                return jsonify({"error": "Authentication required"}), 401
            if session.get('userType') != role:
                return jsonify({"error": "Admin access required"}), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator
