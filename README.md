# Flat Finder Chennai

A web application that helps students near SRM University find and express interest in flat and PG accommodations. Admins (consultants) can manage listings, track interest requests, and coordinate with property owners.

---

## Prerequisites

- **Python 3.10+**
- **MySQL 8+**
- **Node.js 18+** (required for frontend tests only)

---

## Setup

### 1. Clone the repository

```bash
git clone <repository-url>
cd flat-pg-finder
```

### 2. Create a `.env` file

Create a `.env` file at the project root with your database credentials:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=flat_pg_finder
SECRET_KEY=your-secret-key-change-in-production

# Cloudinary (required for admin flat photo uploads on deployed hosts)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Google Analytics (optional — leave empty to disable)
GOOGLE_ANALYTICS_ID=
```

All database and Flask variables have defaults (see `backend/config.py`), so you only need to override what differs from the defaults above. **Cloudinary credentials are required** when adding flats with photos; without them, image uploads will fail.

**`GOOGLE_ANALYTICS_ID`** — Get this from the [Google Analytics](https://analytics.google.com/) dashboard; the format is `G-XXXXXXXXXX`. Leave empty to disable analytics on all pages.

### Cloudinary setup

Flat photos are stored on [Cloudinary](https://cloudinary.com/) (not on the server disk), so images survive redeploys.

1. Create a free account at [cloudinary.com](https://cloudinary.com/users/register/free).
2. Open the [Cloudinary Console Dashboard](https://console.cloudinary.com/).
3. On the dashboard home page, copy **Cloud name**, **API Key**, and **API Secret**.
4. Add them to your `.env` file:

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Existing listings that still use `/static/uploads/...` paths continue to work locally via the static upload route.

### 3. Set up the database

Run the schema script to create the database and tables:

```bash
mysql -u root -p < database/schema.sql
```

Then load the sample data:

```bash
mysql -u root -p < database/sample_data.sql
```

### 4. Install Python dependencies

```bash
pip install -r requirements.txt
```

### 5. Start the Flask server

```bash
python backend/app.py
```

The application will be available at `http://localhost:5000`.

---

## Running Tests

### Backend unit tests

```bash
pytest tests/unit
```

### Backend integration tests

```bash
pytest tests/integration -m integration
```

### Frontend tests

Requires Node.js 18+. Install dependencies first if you haven't already:

```bash
npm install
```

Then run:

```bash
npx vitest --run
```

---

## Sample Login Credentials

These accounts are created by `database/sample_data.sql` and can be used immediately after setup.

| Role    | Email                          | Password    |
|---------|--------------------------------|-------------|
| Student | rahul.kumar@srmist.edu.in      | password123 |
| Admin   | admin@flatpgfinder.in          | password123 |
| student   | bhargav@demo.com         | demo1234 |
| student   | tejasvi@demo.com        | demo1234 |

> **Note:** Passwords are stored as PBKDF2-SHA256 hashes. Plain-text passwords are not stored anywhere in the database.

---

## Project Structure

```
flat_pg_finder/
├── backend/
│   ├── app.py            # Flask application entry point
│   ├── config.py         # Configuration and environment variables
│   ├── db.py             # Database connection pool
│   ├── decorators.py     # Auth/role decorators
│   └── services/         # Business logic (auth, flat, interest, feedback, complaint)
├── frontend/
│   ├── templates/        # Jinja2 HTML templates
│   └── static/           # CSS and JavaScript assets
├── database/
│   ├── schema.sql        # Database schema (run first)
│   └── sample_data.sql   # Sample seed data (run after schema)
├── tests/
│   ├── unit/             # Unit tests (pytest)
│   └── integration/      # Integration tests (pytest, requires DB)
├── requirements.txt      # Python dependencies
└── README.md
```

run this
PS D:\dbms\flatfinder> python -m backend.app