"""
backend/db.py — MySQL connection pool management.

Pool size and name are read from config so they can be tuned via .env
without touching source code.
"""

import mysql.connector
import mysql.connector.pooling
import mysql.connector.errors


class ServiceUnavailableError(Exception):
    """Raised when the database connection pool is exhausted or the DB is unreachable."""


_pool: mysql.connector.pooling.MySQLConnectionPool = None


def init_pool(config: dict) -> None:
    """Initialise the global connection pool. Call once at application startup.

    Args:
        config: dict with keys host, port, user, password, database.
                pool_size is read separately from backend.config so it does
                not need to be included here.
    """
    from backend import config as app_config  # local import avoids circular dependency

    global _pool
    ssl_disabled = app_config.DB_SSL.lower() != 'true'
    _pool = mysql.connector.pooling.MySQLConnectionPool(
        pool_name="flat_pg_pool",
        pool_size=app_config.DB_POOL_SIZE,
        pool_reset_session=True,
        ssl_disabled=ssl_disabled,
        **config,
    )


def get_connection():
    """Borrow a connection from the pool.

    Returns a PooledMySQLConnection. The caller is responsible for closing it
    (which returns it to the pool) in a finally block.

    Raises:
        ServiceUnavailableError: if the pool is exhausted or the DB is unreachable.
    """
    try:
        return _pool.get_connection()
    except mysql.connector.errors.PoolError as e:
        raise ServiceUnavailableError("Connection pool exhausted") from e
    except mysql.connector.Error as e:
        raise ServiceUnavailableError("Database unavailable") from e
