/**
 * utils.js — Shared helper functions for the Flat Finder Chennai frontend.
 *
 * All functions are exported via window assignments for use across pages
 * without a module bundler.
 */

/**
 * Wraps fetch() with a JSON Content-Type header.
 * Throws an Error with the server's error message on non-2xx responses.
 * Re-throws network errors to the caller.
 *
 * @param {string} url
 * @param {RequestInit} [options={}]
 * @returns {Promise<any>} Parsed JSON response body
 */
async function apiFetch(url, options = {}) {
    try {
        const res = await fetch(url, {
            headers: { 'Content-Type': 'application/json' },
            ...options,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
        return data;
    } catch (err) {
        throw err;
    }
}

/**
 * Creates a <p class="error-message"> element and prepends it to the given container.
 *
 * @param {string} message - The error text to display
 * @param {HTMLElement} container - The DOM element to prepend the error into
 */
function showError(message, container) {
    const el = document.createElement('p');
    el.className = 'error-message';
    el.textContent = message;
    container.prepend(el);
}

/**
 * Validates an array of field descriptors against their declared rules.
 *
 * Each descriptor has the shape:
 *   { name: string, value: string, rules: { required?, email?, phone?, minLength? } }
 *
 * Rules:
 *   - required   : value must be non-empty after trimming
 *   - email      : value must match /^[^\s@]+@[^\s@]+\.[^\s@]+$/
 *   - phone      : value must match /^\d{10}$/
 *   - minLength  : value.length must be >= the given number
 *
 * @param {Array<{name: string, value: string, rules: object}>} fields
 * @returns {{ valid: boolean, errors: Object.<string, string> }}
 */
function validate(fields) {
    const errors = {};

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const PHONE_RE = /^\d{10}$/;

    for (const field of fields) {
        const { name, value, rules } = field;
        const trimmed = (value ?? '').trim();

        if (rules.required && trimmed === '') {
            errors[name] = `${name} is required`;
            continue; // skip further checks for this field once required fails
        }

        if (rules.email && trimmed !== '' && !EMAIL_RE.test(trimmed)) {
            errors[name] = `${name} must be a valid email address`;
            continue;
        }

        if (rules.phone && trimmed !== '' && !PHONE_RE.test(trimmed)) {
            errors[name] = `${name} must be exactly 10 digits`;
            continue;
        }

        if (rules.minLength !== undefined && trimmed.length < rules.minLength) {
            errors[name] = `${name} must be at least ${rules.minLength} characters`;
            continue;
        }
    }

    return {
        valid: Object.keys(errors).length === 0,
        errors,
    };
}

/**
 * Checks whether the current user is logged in by calling GET /auth/me.
 * Redirects to login.html if the response is 401 (unauthenticated).
 * Returns the parsed user object on success.
 *
 * @returns {Promise<object>} The current user object
 */
async function requireLogin() {
    const res = await fetch('/auth/me');
    if (res.status === 401) {
        window.location.href = '/login';
        return;
    }
    return res.json();
}

/**
 * Returns an HTML string for a status badge with the appropriate colour class.
 *
 * Status → CSS class:
 *   "Available"    → badge badge--green
 *   "Fast Filling" → badge badge--amber
 *   "Occupied"     → badge badge--red
 *   (unknown)      → badge
 *
 * @param {string} status
 * @returns {string} HTML string
 */
function statusBadge(status) {
    const classes = {
        'Available':    'badge badge--green',
        'Fast Filling': 'badge badge--amber',
        'Occupied':     'badge badge--red',
    };
    return `<span class="${classes[status] ?? 'badge'}">${status}</span>`;
}

// Export all helpers via window so other scripts can use them without a bundler
window.apiFetch     = apiFetch;
window.showError    = showError;
window.validate     = validate;
window.requireLogin = requireLogin;
window.statusBadge  = statusBadge;
