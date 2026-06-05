import os
import cloudinary.uploader
from flask import Flask, jsonify, send_from_directory
from flask import render_template
from datetime import datetime, date, timedelta
from werkzeug.utils import secure_filename

from backend.db import init_pool, ServiceUnavailableError
from backend import config

UPLOAD_FOLDER   = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend', 'static', 'uploads')
ALLOWED_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Gracefully handle missing service blueprints during development
try:
    from backend.services.auth_service import auth_bp
except ImportError:
    auth_bp = None

try:
    from backend.services.flat_service import flat_bp
except ImportError:
    flat_bp = None

try:
    from backend.services.interest_service import interest_bp
except ImportError:
    interest_bp = None

try:
    from backend.services.feedback_service import feedback_bp
except ImportError:
    feedback_bp = None

try:
    from backend.services.complaint_service import complaint_bp
except ImportError:
    complaint_bp = None

try:
    from backend.services.site_feedback_service import site_feedback_bp
except ImportError:
    site_feedback_bp = None


def create_app() -> Flask:
    """Flask application factory."""
    # Templates and static assets live in the frontend/ directory,
    # one level above this file (backend/app.py).
    base_dir = os.path.dirname(os.path.abspath(__file__))
    frontend_dir = os.path.join(base_dir, '..', 'frontend')

    app = Flask(
        __name__,
        template_folder=os.path.join(frontend_dir, 'templates'),
        static_folder=os.path.join(frontend_dir, 'static'),
    )

    # Flask configuration
    app_env = os.getenv('APP_ENV', 'development')

    if config.SECRET_KEY == 'dev-secret-key-change-in-production':
        print(
            'WARNING: Using default SECRET_KEY. Set a strong '
            'SECRET_KEY in your .env for production!'
        )

    app.config['SECRET_KEY'] = config.SECRET_KEY
    app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'

    if app_env == 'production':
        app.config['DEBUG'] = False
        app.config['SESSION_COOKIE_SECURE'] = True
        app.config['SESSION_COOKIE_HTTPONLY'] = True
        app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
        app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=7)
    elif app_env == 'development':
        app.config['DEBUG'] = True

    app.jinja_env.globals['GA_MEASUREMENT_ID'] = config.GOOGLE_ANALYTICS_ID

    # Serialise datetime/date objects returned by MySQL as ISO strings
    app.json.default = lambda obj: obj.isoformat() if isinstance(obj, (datetime, date)) else str(obj)

    # Initialise the database connection pool
    init_pool(config.get_db_config())

    config.configure_cloudinary()

    # Register Blueprints
    if auth_bp is not None:
        app.register_blueprint(auth_bp)
    if flat_bp is not None:
        app.register_blueprint(flat_bp)
    if interest_bp is not None:
        app.register_blueprint(interest_bp)
    if feedback_bp is not None:
        app.register_blueprint(feedback_bp)
    if complaint_bp is not None:
        app.register_blueprint(complaint_bp)
    if site_feedback_bp is not None:
        app.register_blueprint(site_feedback_bp)

    # Global 503 handler for database / pool unavailability
    @app.errorhandler(ServiceUnavailableError)
    def handle_service_unavailable(e):
        return jsonify({"error": "Service temporarily unavailable"}), 503

    return app


app = create_app()


# ------------------- FRONTEND ROUTES -------------------

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/login')
def login_page():
    return render_template('login.html')

@app.route('/register')
def register_page():
    return render_template('register.html')

@app.route('/flat')
def flat_page():
    return render_template('flat_details.html')

@app.route('/admin')
def admin_page():
    return render_template('admin_dashboard.html')

@app.route('/feedback')
def feedback_page():
    return render_template('feedback.html')

@app.route('/complaint')
def complaint_page():
    return render_template('complaint.html')

@app.route('/saved')
def saved_page():
    return render_template('saved.html')

# ── Serve uploaded images ──────────────────────────────────────────────
@app.route('/static/uploads/<path:filename>')
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

# ── Flat creation with multipart image upload ──────────────────────────
@app.route('/flats/upload', methods=['POST'])
def create_flat_with_upload():
    from flask import request, session
    from backend.db import get_connection
    import mysql.connector

    if not session.get('user_id') or session.get('userType') != 'admin':
        return jsonify({"error": "Admin access required"}), 403

    required = ['flat_name', 'location', 'price', 'total_rooms', 'available_rooms', 'status']
    for field in required:
        if not request.form.get(field):
            return jsonify({"error": f"Missing required field: {field}"}), 400

    valid_statuses = ['Available', 'Fast Filling', 'Occupied']
    if request.form['status'] not in valid_statuses:
        return jsonify({"error": "Invalid status value"}), 400

    # Upload images to Cloudinary
    saved_urls = []
    for file in request.files.getlist('images'):
        if file and file.filename and allowed_file(file.filename):
            try:
                result = cloudinary.uploader.upload(file, folder='flat_finder_chennai')
                saved_urls.append(result['secure_url'])
            except Exception as e:
                return jsonify({"error": f"Image upload failed: {e}"}), 500

    image_url = ','.join(saved_urls) if saved_urls else None

    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            "INSERT INTO Flats (flat_name, location, facilities, price, total_rooms, "
            "available_rooms, status, image_url, distance_from_srm) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                request.form['flat_name'].strip(),
                request.form['location'].strip(),
                request.form.get('facilities', '').strip() or None,
                float(request.form['price']),
                int(request.form['total_rooms']),
                int(request.form['available_rooms']),
                request.form['status'],
                image_url,
                float(request.form['distance_from_srm']) if request.form.get('distance_from_srm') else None,
            ),
        )
        conn.commit()
        return jsonify({"id": cursor.lastrowid}), 201
    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"error": "Database error"}), 500
    finally:
        if conn:
            conn.close()

# ------------------------------------------------------

if __name__ == '__main__':
    app.run(
        host=config.FLASK_HOST,
        port=config.FLASK_PORT,
        debug=app.config['DEBUG'],
    )

