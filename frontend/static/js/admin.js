/**
 * admin.js — Admin Dashboard logic for the Flat Finder Chennai frontend.
 *
 * Responsibilities:
 *  - Verify the current user is logged in and is an admin (requireLogin)
 *  - Fetch and render all InterestRequests (GET /interest)
 *  - Allow marking an interest request as "Contacted" (PUT /interest/<id>)
 *  - Fetch and render all Flats for management (GET /flats)
 *  - Handle Add Flat form submission (POST /flats)
 *  - Handle Edit Flat (PUT /flats/<id>) and Delete Flat (DELETE /flats/<id>)
 *
 * Depends on window.apiFetch, window.showError, window.requireLogin,
 * window.statusBadge, window.validate from utils.js.
 */

/* ------------------------------------------------------------------ */
/*  DOM references                                                      */
/* ------------------------------------------------------------------ */
const errorContainer      = document.getElementById('errorContainer');
const interestTableBody   = document.getElementById('interestTableBody');
const noInterestMessage   = document.getElementById('noInterestMessage');
const flatsTableBody      = document.getElementById('flatsTableBody');
const noFlatsMessage      = document.getElementById('noFlatsMessage');
const addFlatForm         = document.getElementById('addFlatForm');
const addFlatError        = document.getElementById('addFlatError');
const logoutLink          = document.getElementById('logoutLink');

// Flagged reviews
const flaggedTableBody    = document.getElementById('flaggedTableBody');
const noFlaggedMessage    = document.getElementById('noFlaggedMessage');

// Interest filter
const interestFlatFilter  = document.getElementById('interestFlatFilter');

// Delete modal
const deleteModal         = document.getElementById('deleteModal');
const deleteModalBody     = document.getElementById('deleteModalBody');
const deleteModalCancel   = document.getElementById('deleteModalCancel');
const deleteModalConfirm  = document.getElementById('deleteModalConfirm');

// Users table
const usersTableBody      = document.getElementById('usersTableBody');
const noUsersMessage      = document.getElementById('noUsersMessage');
const userCategoryFilter  = document.getElementById('userCategoryFilter');
const sortCategoryBtn     = document.getElementById('sortCategoryBtn');

// Module-level state for delete modal
let _pendingDeleteId   = null;
let _pendingDeleteName = '';
let _pendingDeleteType = 'flat'; // 'flat' or 'user'
let _allInterestRequests = [];
let _allUsers = [];
let _userSortOrder = 'student'; // 'student' = students first, 'professional' = professionals first

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Clear all existing error messages from the page-level error container.
 */
function clearErrors() {
    errorContainer.innerHTML = '';
}

/**
 * Format an ISO timestamp string into a human-readable date/time.
 * @param {string} isoString
 * @returns {string}
 */
function formatDate(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString();
}

/**
 * Clear inline field-error spans inside a form.
 * @param {HTMLFormElement} form
 */
function clearFieldErrors(form) {
    form.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
    form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
}

/**
 * Display inline field validation errors returned by validate().
 * @param {Object.<string, string>} errors
 * @param {Object.<string, string>} fieldToErrorId  map of field name → error span id
 * @param {Object.<string, string>} fieldToInputId  map of field name → input id
 */
function renderFieldErrors(errors, fieldToErrorId, fieldToInputId) {
    for (const [field, message] of Object.entries(errors)) {
        const errorSpan = document.getElementById(fieldToErrorId[field]);
        const inputEl   = document.getElementById(fieldToInputId[field]);
        if (errorSpan) errorSpan.textContent = message;
        if (inputEl)   inputEl.classList.add('is-invalid');
    }
}

/* ------------------------------------------------------------------ */
/*  Interest Requests                                                   */
/* ------------------------------------------------------------------ */

/**
 * Fetch all interest requests from GET /interest and render them.
 */
async function loadInterestRequests() {
    try {
        const requests = await window.apiFetch('/interest');
        _allInterestRequests = requests || [];
        renderInterestTable(_allInterestRequests);
        populateInterestFilter(_allInterestRequests);
    } catch (err) {
        window.showError(err.message || 'Failed to load interest requests.', errorContainer);
    }
}

/* ------------------------------------------------------------------ */
/*  Flagged Reviews                                                     */
/* ------------------------------------------------------------------ */

async function loadFlaggedReviews() {
    try {
        const rows = await window.apiFetch('/feedback/flagged');
        renderFlaggedTable(rows);
        // Update stat card
        const el = document.getElementById('statFlagged');
        if (el) el.textContent = rows ? rows.length : 0;
    } catch (err) {
        // Non-critical — silently ignore if endpoint not yet available
        const el = document.getElementById('statFlagged');
        if (el) el.textContent = 0;
    }
}

function renderFlaggedTable(rows) {
    if (!flaggedTableBody) return;
    flaggedTableBody.innerHTML = '';

    if (!rows || rows.length === 0) {
        if (noFlaggedMessage) noFlaggedMessage.classList.remove('hidden');
        return;
    }

    if (noFlaggedMessage) noFlaggedMessage.classList.add('hidden');

    rows.forEach(row => {
        const tr = document.createElement('tr');
        tr.dataset.id = row.id;
        tr.innerHTML = `
            <td>${escapeHtml(row.flat_name)}</td>
            <td>${escapeHtml(row.userName)}</td>
            <td>${row.ratings} ★</td>
            <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"
                title="${escapeHtml(row.feedback_text)}">${escapeHtml(row.feedback_text)}</td>
            <td>${formatDate(row.created_at)}</td>
            <td>
                <button class="btn btn--danger btn-delete-review"
                        data-id="${row.id}"
                        aria-label="Delete review by ${escapeHtml(row.userName)}">
                    Delete Review
                </button>
            </td>
        `;
        flaggedTableBody.appendChild(tr);
    });

    flaggedTableBody.querySelectorAll('.btn-delete-review').forEach(btn => {
        btn.addEventListener('click', handleDeleteReview);
    });
}

async function handleDeleteReview(event) {
    const btn = event.currentTarget;
    const id  = btn.dataset.id;
    btn.disabled = true;

    try {
        await window.apiFetch(`/feedback/${id}`, { method: 'DELETE' });

        const row = flaggedTableBody.querySelector(`tr[data-id="${id}"]`);
        if (row) {
            row.classList.add('row-removing');
            row.addEventListener('transitionend', () => {
                row.remove();
                const remaining = flaggedTableBody.querySelectorAll('tr').length;
                const el = document.getElementById('statFlagged');
                if (el) el.textContent = remaining;
                if (remaining === 0 && noFlaggedMessage) noFlaggedMessage.classList.remove('hidden');
            }, { once: true });
        }
    } catch (err) {
        window.showError(err.message || 'Failed to delete review.', errorContainer);
        btn.disabled = false;
    }
}

/**
 * Render the interest requests table body.
 * @param {Array} requests
 */
function renderInterestTable(requests) {
    interestTableBody.innerHTML = '';

    if (!requests || requests.length === 0) {
        noInterestMessage.classList.remove('hidden');
        return;
    }

    noInterestMessage.classList.add('hidden');

    for (const req of requests) {
        const tr = document.createElement('tr');
        tr.dataset.id = req.id;
        tr.dataset.flatName = (req.flat_name || '').toLowerCase();
        tr.innerHTML = buildInterestRow(req);
        interestTableBody.appendChild(tr);
    }

    // Attach "Mark Contacted" button listeners
    interestTableBody.querySelectorAll('.btn-mark-contacted').forEach(btn => {
        btn.addEventListener('click', handleMarkContacted);
    });
}

/**
 * Populate the flat filter dropdown from unique flat names in interest data.
 * @param {Array} requests
 */
function populateInterestFilter(requests) {
    if (!interestFlatFilter) return;
    // Keep "All Flats" option, remove old dynamic options
    while (interestFlatFilter.options.length > 1) interestFlatFilter.remove(1);

    const uniqueFlats = [...new Set((requests || []).map(r => r.flat_name).filter(Boolean))].sort();
    uniqueFlats.forEach(name => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        interestFlatFilter.appendChild(opt);
    });
}

/**
 * Filter interest table rows client-side by flat name.
 */
function filterInterestByFlat() {
    if (!interestFlatFilter) return;
    const selected = interestFlatFilter.value.toLowerCase();
    interestTableBody.querySelectorAll('tr').forEach(tr => {
        if (!selected || tr.dataset.flatName === selected) {
            tr.style.display = '';
        } else {
            tr.style.display = 'none';
        }
    });
}

/**
 * Build the inner HTML for a single interest request table row.
 * @param {object} req
 * @returns {string}
 */
function buildInterestRow(req) {
    const isContacted = req.status === 'Contacted';
    const statusHtml  = isContacted
        ? `<span class="badge badge--green">Contacted</span>`
        : `<span class="badge badge--amber">Pending</span>`;

    const btnDisabled = isContacted ? 'disabled' : '';
    const btnTitle    = isContacted ? 'Already contacted' : 'Mark as Contacted';

    return `
        <td>${escapeHtml(req.name)}</td>
        <td>${escapeHtml(req.contact)}</td>
        <td>${escapeHtml(req.flat_name)}</td>
        <td>${formatDate(req.request_date)}</td>
        <td id="status-${req.id}">${statusHtml}</td>
        <td>
            <button
                class="btn btn--primary btn-mark-contacted"
                data-id="${req.id}"
                ${btnDisabled}
                title="${btnTitle}"
                aria-label="Mark interest request ${req.id} as contacted"
            >
                Mark Contacted
            </button>
        </td>
    `;
}

/**
 * Handle click on "Mark Contacted" button.
 * Calls PUT /interest/<id> with { status: "Contacted" } and re-renders the row's status cell.
 * @param {MouseEvent} event
 */
async function handleMarkContacted(event) {
    const btn = event.currentTarget;
    const id  = btn.dataset.id;

    btn.disabled = true;

    try {
        await window.apiFetch(`/interest/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ status: 'Contacted' }),
        });

        // Re-render just the status cell and disable the button permanently
        const statusCell = document.getElementById(`status-${id}`);
        if (statusCell) {
            statusCell.innerHTML = `<span class="badge badge--green">Contacted</span>`;
        }
        btn.title = 'Already contacted';
        btn.setAttribute('aria-label', `Interest request ${id} already contacted`);
    } catch (err) {
        window.showError(err.message || 'Failed to update interest request status.', errorContainer);
        // Re-enable button so the admin can retry
        btn.disabled = false;
    }
}

/* ------------------------------------------------------------------ */
/*  Flat Management — Load & Render                                     */
/* ------------------------------------------------------------------ */

/**
 * Fetch all flats from GET /flats and render the management table.
 */
async function loadFlats() {
    try {
        // Append a timestamp to bust any browser-level HTTP cache
        const flats = await window.apiFetch('/flats?t=' + Date.now());
        renderFlatsTable(flats);
        // Refresh stats with latest data
        const requests = await window.apiFetch('/interest').catch(() => []);
        updateStats(flats, requests);
    } catch (err) {
        window.showError(err.message || 'Failed to load flats.', errorContainer);
    }
}

/**
 * Render the flats management table body.
 * @param {Array} flats
 */
function renderFlatsTable(flats) {
    flatsTableBody.innerHTML = '';

    if (!flats || flats.length === 0) {
        noFlatsMessage.classList.remove('hidden');
        return;
    }

    noFlatsMessage.classList.add('hidden');

    for (const flat of flats) {
        const tr = document.createElement('tr');
        tr.dataset.id = flat.id;
        tr.innerHTML = buildFlatRow(flat);
        flatsTableBody.appendChild(tr);
    }

    // Attach edit and delete listeners
    flatsTableBody.querySelectorAll('.btn-edit-flat').forEach(btn => {
        btn.addEventListener('click', handleEditFlat);
    });
    flatsTableBody.querySelectorAll('.btn-delete-flat').forEach(btn => {
        btn.addEventListener('click', handleDeleteFlat);
    });
}

/**
 * Build the inner HTML for a single flat management table row.
 * @param {object} flat
 * @returns {string}
 */
function buildFlatRow(flat) {
    return `
        <td>${escapeHtml(flat.flat_name)}</td>
        <td>${escapeHtml(flat.location)}</td>
        <td>₹${Number(flat.price).toLocaleString()}</td>
        <td>${(flat.available_rooms ?? 0)} / ${(flat.total_rooms ?? 0)}</td>
        <td>${window.statusBadge(flat.status)}</td>
        <td>
            <button
                class="btn btn--secondary btn-edit-flat"
                data-id="${flat.id}"
                aria-label="Edit flat ${escapeHtml(flat.flat_name)}"
                style="margin-right: 0.5rem;"
            >
                Edit
            </button>
            <button
                class="btn btn--danger btn-delete-flat"
                data-id="${flat.id}"
                data-name="${escapeHtml(flat.flat_name)}"
                aria-label="Delete flat ${escapeHtml(flat.flat_name)}"
            >
                Delete
            </button>
        </td>
    `;
}

/* ------------------------------------------------------------------ */
/*  Flat Management — Add                                               */
/* ------------------------------------------------------------------ */

/**
 * Handle Add Flat form submission.
 * Uses multipart/form-data so image files can be uploaded.
 * @param {SubmitEvent} event
 */
async function handleAddFlat(event) {
    event.preventDefault();
    clearErrors();
    clearFieldErrors(addFlatForm);
    addFlatError.innerHTML = '';

    const flatName       = document.getElementById('flatName').value;
    const flatLocation   = document.getElementById('flatLocation').value;
    const flatPrice      = document.getElementById('flatPrice').value;
    const flatTotalRooms = document.getElementById('flatTotalRooms').value;
    const flatAvailRooms = document.getElementById('flatAvailableRooms').value;
    const flatStatus     = document.getElementById('flatStatus').value;
    const flatFacilities = document.getElementById('flatFacilities').value;
    const flatDistance   = document.getElementById('flatDistance') ? document.getElementById('flatDistance').value : '';
    const flatWhatsapp   = document.getElementById('flatWhatsapp') ? document.getElementById('flatWhatsapp').value : '';

    // Client-side validation for required fields
    const { valid, errors } = window.validate([
        { name: 'flat_name',       value: flatName,       rules: { required: true } },
        { name: 'location',        value: flatLocation,   rules: { required: true } },
        { name: 'price',           value: flatPrice,      rules: { required: true } },
        { name: 'total_rooms',     value: flatTotalRooms, rules: { required: true } },
        { name: 'available_rooms', value: flatAvailRooms, rules: { required: true } },
        { name: 'status',          value: flatStatus,     rules: { required: true } },
    ]);

    if (!valid) {
        renderFieldErrors(errors, {
            flat_name:       'flatNameError',
            location:        'flatLocationError',
            price:           'flatPriceError',
            total_rooms:     'flatTotalRoomsError',
            available_rooms: 'flatAvailableRoomsError',
            status:          'flatStatusError',
        }, {
            flat_name:       'flatName',
            location:        'flatLocation',
            price:           'flatPrice',
            total_rooms:     'flatTotalRooms',
            available_rooms: 'flatAvailableRooms',
            status:          'flatStatus',
        });
        return;
    }

    // Build FormData for multipart upload
    const formData = new FormData();
    formData.append('flat_name',       flatName.trim());
    formData.append('location',        flatLocation.trim());
    formData.append('price',           flatPrice);
    formData.append('total_rooms',     flatTotalRooms);
    formData.append('available_rooms', flatAvailRooms);
    formData.append('status',          flatStatus);
    formData.append('facilities',      flatFacilities.trim());
    if (flatDistance.trim()) formData.append('distance_from_srm', flatDistance.trim());
    if (flatWhatsapp.trim()) formData.append('whatsapp_number', flatWhatsapp.trim());

    // Attach selected image files (from upload.js)
    const files = window.getSelectedFiles ? window.getSelectedFiles() : [];
    files.forEach(file => formData.append('images', file));

    try {
        // Use fetch directly (not apiFetch) — no Content-Type header so browser sets multipart boundary
        const res = await fetch('/flats/upload', {
            method: 'POST',
            body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

        addFlatForm.reset();
        // Clear image previews
        if (window.getSelectedFiles) {
            window.getSelectedFiles().length = 0;
            const pg = document.getElementById('previewGrid');
            const uc = document.getElementById('uploadCount');
            if (pg) pg.innerHTML = '';
            if (uc) uc.textContent = 'No photos selected';
        }
        await loadFlats();
    } catch (err) {
        window.showError(err.message || 'Failed to add flat.', addFlatError);
    }
}

/* ------------------------------------------------------------------ */
/*  Flat Management — Edit                                              */
/* ------------------------------------------------------------------ */

/**
 * Handle click on "Edit" button for a flat.
 * Uses prompt() dialogs to collect updated values, then calls PUT /flats/<id>.
 * @param {MouseEvent} event
 */
async function handleEditFlat(event) {
    clearErrors();
    const id = event.currentTarget.dataset.id;

    // Fetch current flat data to pre-populate prompts
    let flat;
    try {
        flat = await window.apiFetch(`/flats/${id}`);
    } catch (err) {
        window.showError(err.message || 'Failed to load flat data for editing.', errorContainer);
        return;
    }

    // Collect updated values via prompt dialogs
    const flatName       = prompt('Flat Name:', flat.flat_name);
    if (flatName === null) return; // user cancelled

    const location       = prompt('Location:', flat.location);
    if (location === null) return;

    const price          = prompt('Price (₹/month):', flat.price);
    if (price === null) return;

    const totalRooms     = prompt('Total Rooms:', flat.total_rooms);
    if (totalRooms === null) return;

    const availableRooms = prompt('Available Rooms:', flat.available_rooms);
    if (availableRooms === null) return;

    const status         = prompt('Status (Available / Fast Filling / Occupied):', flat.status);
    if (status === null) return;

    const facilities     = prompt('Facilities:', flat.facilities ?? '');
    if (facilities === null) return;

    const imageUrl       = prompt('Image URL:', flat.image_url ?? '');
    if (imageUrl === null) return;

    const whatsappNumber = prompt('WhatsApp Number (with country code, no + or spaces):', flat.whatsapp_number ?? '');
    if (whatsappNumber === null) return;

    // Basic validation
    if (!flatName.trim() || !location.trim() || !price.trim() || !totalRooms.trim() ||
        !availableRooms.trim() || !status.trim()) {
        window.showError('All required fields must be filled in.', errorContainer);
        return;
    }

    const validStatuses = ['Available', 'Fast Filling', 'Occupied'];
    if (!validStatuses.includes(status.trim())) {
        window.showError('Status must be one of: Available, Fast Filling, Occupied.', errorContainer);
        return;
    }

    const payload = {
        flat_name:        flatName.trim(),
        location:         location.trim(),
        price:            parseFloat(price),
        total_rooms:      parseInt(totalRooms, 10),
        available_rooms:  parseInt(availableRooms, 10),
        status:           status.trim(),
        facilities:       facilities.trim() || null,
        image_url:        imageUrl.trim() || null,
        whatsapp_number:  whatsappNumber.trim() || null,
    };

    try {
        await window.apiFetch(`/flats/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        });

        await loadFlats();
    } catch (err) {
        window.showError(err.message || 'Failed to update flat.', errorContainer);
    }
}

/* ------------------------------------------------------------------ */
/*  Flat Management — Delete (custom modal)                             */
/* ------------------------------------------------------------------ */

/**
 * Open the delete confirmation modal for a flat.
 * @param {MouseEvent} event
 */
async function handleDeleteFlat(event) {
    clearErrors();
    const btn  = event.currentTarget;
    const id   = btn.dataset.id;
    const name = btn.dataset.name || 'this flat';

    _pendingDeleteId   = id;
    _pendingDeleteName = name;
    _pendingDeleteType = 'flat';

    deleteModalBody.textContent =
        `Are you sure you want to delete "${name}"? This action cannot be undone.`;
    deleteModal.classList.add('is-open');
}

function closeDeleteModal() {
    deleteModal.classList.remove('is-open');
    _pendingDeleteId   = null;
    _pendingDeleteName = '';
    _pendingDeleteType = 'flat';
}

async function confirmDelete() {
    if (!_pendingDeleteId) return;
    const id   = _pendingDeleteId;
    const type = _pendingDeleteType;
    closeDeleteModal();

    if (type === 'user') {
        try {
            await window.apiFetch(`/users/${id}`, { method: 'DELETE' });
            const row = usersTableBody.querySelector(`tr[data-id="${id}"]`);
            if (row) {
                row.classList.add('row-removing');
                row.addEventListener('transitionend', () => {
                    row.remove();
                    const remaining = usersTableBody.querySelectorAll('tr').length;
                    const el = document.getElementById('statTotalUsers');
                    if (el) el.textContent = remaining;
                    if (remaining === 0 && noUsersMessage) noUsersMessage.classList.remove('hidden');
                }, { once: true });
            }
            // Remove from in-memory list too
            _allUsers = _allUsers.filter(u => String(u.id) !== String(id));
        } catch (err) {
            window.showError(err.message || 'Failed to delete user.', errorContainer);
        }
        return;
    }

    // Default: flat deletion
    try {
        await window.apiFetch(`/flats/${id}`, { method: 'DELETE' });

        // Fade-out the row then remove it
        const row = flatsTableBody.querySelector(`tr[data-id="${id}"]`);
        if (row) {
            row.classList.add('row-removing');
            row.addEventListener('transitionend', () => {
                row.remove();
                // Update Total Listings stat
                const remaining = flatsTableBody.querySelectorAll('tr').length;
                const el = document.getElementById('statTotalListings');
                if (el) el.textContent = remaining;
                if (remaining === 0) noFlatsMessage.classList.remove('hidden');
            }, { once: true });
        }
    } catch (err) {
        window.showError(err.message || 'Failed to delete flat.', errorContainer);
    }
}

/* ------------------------------------------------------------------ */
/*  Logout                                                              */
/* ------------------------------------------------------------------ */

/**
 * Handle logout link click.
 */
async function handleLogout(event) {
    event.preventDefault();
    try {
        await window.apiFetch('/auth/logout', { method: 'POST' });
    } catch (_) {
        // Ignore errors — redirect regardless
    }
    window.location.href = '/login';
}

/* ------------------------------------------------------------------ */
/*  Utility — HTML escaping                                             */
/* ------------------------------------------------------------------ */

/**
 * Escape a string for safe insertion into HTML text content.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* ------------------------------------------------------------------ */
/*  Registered Users                                                    */
/* ------------------------------------------------------------------ */

async function loadUsers() {
    try {
        const users = await window.apiFetch('/users');
        _allUsers = users || [];
        renderUsersTable(_allUsers);
        const el = document.getElementById('statTotalUsers');
        if (el) el.textContent = _allUsers.length;
    } catch (err) {
        // Non-critical — silently ignore if not admin
        const el = document.getElementById('statTotalUsers');
        if (el) el.textContent = 0;
    }
}

function buildCategoryBadge(category) {
    if (category === 'professional') {
        return `<span class="badge badge--professional">Professional</span>`;
    }
    return `<span class="badge badge--student">Student</span>`;
}

function renderUsersTable(users) {
    if (!usersTableBody) return;
    usersTableBody.innerHTML = '';

    if (!users || users.length === 0) {
        if (noUsersMessage) noUsersMessage.classList.remove('hidden');
        return;
    }

    if (noUsersMessage) noUsersMessage.classList.add('hidden');

    users.forEach(user => {
        const tr = document.createElement('tr');
        tr.dataset.id = user.id;
        tr.dataset.category = (user.user_category || 'student').toLowerCase();
        tr.innerHTML = `
            <td>${escapeHtml(user.username)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${escapeHtml(user.contactNo || '—')}</td>
            <td>${buildCategoryBadge(user.user_category || 'student')}</td>
            <td>${formatDate(user.created_at)}</td>
            <td>
                <button class="btn btn--danger btn-delete-user"
                        data-id="${user.id}"
                        data-name="${escapeHtml(user.username)}"
                        aria-label="Delete user ${escapeHtml(user.username)}">
                    Delete
                </button>
            </td>
        `;
        usersTableBody.appendChild(tr);
    });

    usersTableBody.querySelectorAll('.btn-delete-user').forEach(btn => {
        btn.addEventListener('click', handleDeleteUser);
    });
}

function handleDeleteUser(event) {
    const btn  = event.currentTarget;
    const id   = btn.dataset.id;
    const name = btn.dataset.name || 'this user';

    _pendingDeleteId   = id;
    _pendingDeleteName = name;
    _pendingDeleteType = 'user';

    deleteModalBody.textContent =
        `Are you sure you want to delete user "${name}"? This action cannot be undone.`;
    deleteModal.classList.add('is-open');
}

function filterAndRenderUsers() {
    if (!userCategoryFilter) return;
    const selectedCategory = userCategoryFilter.value.toLowerCase();

    let filtered = _allUsers.slice();

    // Filter
    if (selectedCategory) {
        filtered = filtered.filter(u => (u.user_category || 'student') === selectedCategory);
    }

    // Sort
    filtered.sort((a, b) => {
        const aIs = (a.user_category || 'student') === _userSortOrder ? -1 : 1;
        const bIs = (b.user_category || 'student') === _userSortOrder ? -1 : 1;
        return aIs - bIs;
    });

    renderUsersTable(filtered);
}

/* ------------------------------------------------------------------ */
/*  Initialisation                                                      */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Stats Bar                                                           */
/* ------------------------------------------------------------------ */

function updateStats(flats, requests) {
    const totalListings = flats ? flats.length : 0;
    const pending       = requests ? requests.filter(r => r.status === 'Pending').length : 0;
    const contacted     = requests ? requests.filter(r => r.status === 'Contacted').length : 0;
    const students      = requests ? new Set(requests.map(r => r.contact)).size : 0;

    const el = (id) => document.getElementById(id);
    if (el('statTotalListings')) el('statTotalListings').textContent = totalListings;
    if (el('statPending'))       el('statPending').textContent       = pending;
    if (el('statContacted'))     el('statContacted').textContent     = contacted;
    if (el('statStudents'))      el('statStudents').textContent      = students;
    // statFlagged is updated by loadFlaggedReviews()
}

/* ------------------------------------------------------------------ */
/*  Initialisation                                                      */
/* ------------------------------------------------------------------ */

/**
 * Bootstrap the admin dashboard:
 *  1. Verify login and admin role — redirect non-admins to /.
 *  2. Load interest requests and flats.
 *  3. Populate stats bar.
 *  4. Attach form and logout listeners.
 */
async function init() {
    const user = await window.requireLogin();
    if (!user) return;

    if (user.userType !== 'admin') {
        window.location.href = '/';
        return;
    }

    const [requests, flats] = await Promise.all([
        window.apiFetch('/interest').catch(() => []),
        window.apiFetch('/flats?t=' + Date.now()).catch(() => []),
    ]);

    _allInterestRequests = requests || [];
    renderInterestTable(_allInterestRequests);
    populateInterestFilter(_allInterestRequests);
    renderFlatsTable(flats);
    updateStats(flats, _allInterestRequests);

    // Load flagged reviews
    await loadFlaggedReviews();

    // Load registered users
    await loadUsers();

    // Load site feedback
    await loadSiteFeedback();

    // Users filter + sort
    if (userCategoryFilter) {
        userCategoryFilter.addEventListener('change', filterAndRenderUsers);
    }
    if (sortCategoryBtn) {
        sortCategoryBtn.addEventListener('click', () => {
            _userSortOrder = _userSortOrder === 'student' ? 'professional' : 'student';
            sortCategoryBtn.textContent = _userSortOrder === 'student'
                ? 'Sort: Students First'
                : 'Sort: Professionals First';
            filterAndRenderUsers();
        });
    }

    // Interest flat filter
    if (interestFlatFilter) {
        interestFlatFilter.addEventListener('change', filterInterestByFlat);
    }

    // Delete modal wiring
    if (deleteModalCancel)  deleteModalCancel.addEventListener('click', closeDeleteModal);
    if (deleteModalConfirm) deleteModalConfirm.addEventListener('click', confirmDelete);
    if (deleteModal) {
        deleteModal.addEventListener('click', (e) => {
            if (e.target === deleteModal) closeDeleteModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && deleteModal && deleteModal.classList.contains('is-open')) {
            closeDeleteModal();
        }
    });

    addFlatForm.addEventListener('submit', handleAddFlat);
    logoutLink.addEventListener('click', handleLogout);
}

/* ------------------------------------------------------------------ */
/*  Site Feedback                                                       */
/* ------------------------------------------------------------------ */

async function loadSiteFeedback() {
    try {
        const rows = await window.apiFetch('/site-feedback');
        renderSiteFeedbackTable(rows);
        const el = document.getElementById('statSiteFeedback');
        if (el) el.textContent = rows ? rows.length : 0;
    } catch (err) {
        const el = document.getElementById('statSiteFeedback');
        if (el) el.textContent = 0;
    }
}

function renderSiteFeedbackTable(rows) {
    const tbody    = document.getElementById('siteFeedbackTableBody');
    const noMsg    = document.getElementById('noSiteFeedbackMessage');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (!rows || rows.length === 0) {
        if (noMsg) noMsg.classList.remove('hidden');
        return;
    }

    if (noMsg) noMsg.classList.add('hidden');

    rows.forEach(row => {
        const filledStars = '★'.repeat(row.rating);
        const emptyStars  = '☆'.repeat(5 - row.rating);
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="color:var(--gold);font-size:1rem;letter-spacing:0.05em;">${filledStars}<span style="opacity:0.3;">${emptyStars}</span></td>
            <td style="max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"
                title="${escapeHtml(row.feedback_text || '')}">${escapeHtml(row.feedback_text || '—')}</td>
            <td>${escapeHtml(row.page || '—')}</td>
            <td>${formatDate(row.created_at)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Run on DOM ready
document.addEventListener('DOMContentLoaded', init);
