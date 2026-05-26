/**
 * listings.js — Flat listing page logic for the Flat Finder Chennai frontend.
 * Depends on window.apiFetch, window.showError from utils.js.
 */

// ── Module-level state ────────────────────────────────────────────────────────

let allFlats       = [];

// Advanced filter state
const filterState = {
    search:           '',
    priceMin:         0,
    priceMax:         25000,
    genders:          new Set(),   // 'Boys' | 'Girls' | 'Unisex'
    facilities:       new Set(),   // e.g. 'WiFi', 'AC', ...
    maxDistance:      null,        // null = any, or a number (km)
    knownDistOnly:    false,
};

// ── DOM refs ──────────────────────────────────────────────────────────────────

const flatGrid            = document.getElementById('flatGrid');
const errorContainer      = document.getElementById('errorContainer');

const searchInput         = document.getElementById('searchInput');
const priceMinEl          = document.getElementById('priceMin');
const priceMaxEl          = document.getElementById('priceMax');
const rangeFill           = document.getElementById('rangeFill');
const priceRangeLabel     = document.getElementById('priceRangeLabel');
const distanceFilter      = document.getElementById('distanceFilter');
const knownDistOnly       = document.getElementById('knownDistanceOnly');
const clearFiltersBtn     = document.getElementById('clearFiltersBtn');
const activeFilterCount   = document.getElementById('activeFilterCount');

// Toggle
const filterToggleBtn     = document.getElementById('filterToggleBtn');
const filterPanelCollapse = document.getElementById('filterPanelCollapse');
let   panelOpen           = false;

// ── Helpers ───────────────────────────────────────────────────────────────────

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function statusBadgeClass(status) {
    if (status === 'Available')    return 'available';
    if (status === 'Fast Filling') return 'fast-filling';
    if (status === 'Occupied')     return 'occupied';
    return '';
}

function isValidUrl(url) {
    if (!url) return false;
    if (url.startsWith('/') || url.startsWith('./')) return true;
    try {
        const p = new URL(url);
        return p.protocol === 'http:' || p.protocol === 'https:';
    } catch { return false; }
}

function formatPrice(val) {
    return '₹' + Number(val).toLocaleString('en-IN');
}

/**
 * Detect gender category from flat_name.
 * Returns 'Boys' | 'Girls' | 'Unisex'
 */
function detectGender(flatName) {
    const n = (flatName || '').toLowerCase();
    if (/boys|mens/.test(n))    return 'Boys';
    if (/ladies|girls/.test(n)) return 'Girls';
    return 'Unisex';
}

/**
 * Check whether a flat's facilities string contains ALL of the required facilities.
 * @param {string} facilitiesStr  comma-separated string from DB
 * @param {Set<string>} required  set of required facility names
 */
function hasFacilities(facilitiesStr, required) {
    if (required.size === 0) return true;
    const available = (facilitiesStr || '')
        .split(',')
        .map(s => s.trim().toLowerCase());
    for (const req of required) {
        if (!available.some(a => a.includes(req.toLowerCase()))) return false;
    }
    return true;
}

// ── Master filter function ────────────────────────────────────────────────────

/**
 * Apply ALL active filters (AND logic) to allFlats and return the matching subset.
 * Location pill filter is applied first, then the advanced filters.
 */
function applyFilters() {
    let result = allFlats;

    // 1. Search by flat_name
    const q = filterState.search.trim().toLowerCase();
    if (q) {
        result = result.filter(f => (f.flat_name || '').toLowerCase().includes(q));
    }

    // 2. Price range
    result = result.filter(f => {
        const p = Number(f.price);
        return p >= filterState.priceMin && p <= filterState.priceMax;
    });

    // 3. Gender
    if (filterState.genders.size > 0) {
        result = result.filter(f => filterState.genders.has(detectGender(f.flat_name)));
    }

    // 4. Facilities (ALL must match)
    if (filterState.facilities.size > 0) {
        result = result.filter(f => hasFacilities(f.facilities, filterState.facilities));
    }

    // 5. Distance
    if (filterState.knownDistOnly) {
        result = result.filter(f => f.distance_from_srm != null);
    }
    if (filterState.maxDistance !== null) {
        result = result.filter(f => {
            // NULL distance → always show (unless knownDistOnly is checked, handled above)
            if (f.distance_from_srm == null) return true;
            return f.distance_from_srm <= filterState.maxDistance;
        });
    }

    return result;
}

// ── Active filter count badge + toggle button state ──────────────────────────

function updateActiveCount() {
    let count = 0;
    if (filterState.search)                                        count++;
    if (filterState.priceMin > 0 || filterState.priceMax < 25000) count++;
    if (filterState.genders.size > 0)                             count++;
    if (filterState.facilities.size > 0)                          count++;
    if (filterState.maxDistance !== null)                          count++;
    if (filterState.knownDistOnly)                                 count++;

    // Update the badge inside the panel header (existing element)
    if (count > 0) {
        activeFilterCount.textContent = count;
        activeFilterCount.style.display = 'inline-flex';
    } else {
        activeFilterCount.style.display = 'none';
    }

    // Update the toggle button label and glow
    const countSpan = filterToggleBtn.querySelector('.toggle-count');
    if (count > 0) {
        if (countSpan) {
            countSpan.textContent = count;
            countSpan.style.display = 'inline-flex';
        }
        // Glow only when panel is closed so user knows filters are active
        if (!panelOpen) {
            filterToggleBtn.classList.add('has-active-filters');
        } else {
            filterToggleBtn.classList.remove('has-active-filters');
        }
    } else {
        if (countSpan) countSpan.style.display = 'none';
        filterToggleBtn.classList.remove('has-active-filters');
    }
}

// ── Re-render after any filter change ────────────────────────────────────────

function applyAndRender() {
    updateActiveCount();
    renderFlats(applyFilters());
}

// ── Wishlist helpers (localStorage) ──────────────────────────────────────────

const SAVED_KEY = 'savedFlats';

function getSavedIds() {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; }
    catch { return []; }
}

function setSavedIds(ids) {
    localStorage.setItem(SAVED_KEY, JSON.stringify(ids));
}

function isSaved(id) {
    return getSavedIds().includes(Number(id));
}

function toggleSaved(id) {
    const ids = getSavedIds();
    const n   = Number(id);
    const idx = ids.indexOf(n);
    if (idx === -1) { ids.push(n); } else { ids.splice(idx, 1); }
    setSavedIds(ids);
    return idx === -1; // true = now saved
}

/** Show a brief tooltip at the bottom of the screen. */
let _tooltipTimer = null;
function showGuestTooltip(msg) {
    let tip = document.getElementById('bookmarkTooltip');
    if (!tip) {
        tip = document.createElement('div');
        tip.id = 'bookmarkTooltip';
        tip.className = 'bookmark-tooltip';
        document.body.appendChild(tip);
    }
    tip.textContent = msg;
    tip.classList.add('visible');
    clearTimeout(_tooltipTimer);
    _tooltipTimer = setTimeout(() => tip.classList.remove('visible'), 2200);
}

// ── Render Cards ──────────────────────────────────────────────────────────────

function renderFlats(flats) {
    flatGrid.innerHTML = '';

    if (flats.length === 0) {
        const msg = document.createElement('p');
        msg.className = 'no-results';
        // Distinguish between "no flats at all" vs "filters eliminated everything"
        const hasActiveFilters = filterState.search || filterState.priceMin > 0 ||
            filterState.priceMax < 25000 || filterState.genders.size > 0 ||
            filterState.facilities.size > 0 || filterState.maxDistance !== null ||
            filterState.knownDistOnly;
        msg.textContent = hasActiveFilters
            ? 'No listings match your filters.'
            : 'No flats are currently listed.';
        flatGrid.appendChild(msg);
        return;
    }

    flats.forEach((flat) => {
        const card = document.createElement('article');
        card.className = 'flat-card';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', `View details for ${flat.flat_name}`);

        const imgSrc  = flat.image_url ? flat.image_url.split(',')[0].trim() : '';
        const imgHtml = isValidUrl(imgSrc)
            ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(flat.flat_name)}" loading="lazy" />`
            : `<div class="flat-card__img-placeholder">🏠</div>`;

        // Distance display
        let distHtml = '';
        if (flat.distance_from_srm != null) {
            distHtml = `<p class="flat-card__distance">📍 ${Number(flat.distance_from_srm).toFixed(1)} km from SRM Gate</p>`;
        } else {
            distHtml = `<p class="flat-card__distance"><span class="dist-na">Distance N/A</span></p>`;
        }

        card.innerHTML = `
            <div class="flat-card__img-wrap">
                ${imgHtml}
                <span class="flat-card__status-badge ${statusBadgeClass(flat.status)}">${escapeHtml(flat.status)}</span>
            </div>
            <div class="flat-card__body">
                <h2 class="flat-card__title">${escapeHtml(flat.flat_name)}</h2>
                <p class="flat-card__location">📍 ${escapeHtml(flat.location)}</p>
                <p class="flat-card__price">₹${Number(flat.price).toLocaleString('en-IN')}<span style="font-size:0.75rem;font-weight:400;color:var(--muted)"> / month</span></p>
                <p class="flat-card__rooms">${flat.available_rooms} room(s) available</p>
                ${distHtml}
            </div>
            <div class="flat-card__footer">
                <span class="btn btn--outline">View Details →</span>
            </div>
        `;

        // ── Bookmark button ──────────────────────────────────────────────────
        const bm = document.createElement('button');
        bm.className = 'bookmark-btn' + (isSaved(flat.id) ? ' saved' : '');
        bm.setAttribute('aria-label', 'Save flat');
        bm.setAttribute('type', 'button');
        bm.textContent = isSaved(flat.id) ? '★' : '☆';
        bm.addEventListener('click', async (e) => {
            e.stopPropagation();
            // Guest check via navbar.js cached user or fresh /auth/me call
            const res = await fetch('/auth/me', { credentials: 'include' });
            if (!res.ok) {
                showGuestTooltip('Login to save flats');
                return;
            }
            const nowSaved = toggleSaved(flat.id);
            bm.textContent = nowSaved ? '★' : '☆';
            bm.classList.toggle('saved', nowSaved);
            bm.classList.add('pop');
            bm.addEventListener('animationend', () => bm.classList.remove('pop'), { once: true });
        });
        card.querySelector('.flat-card__img-wrap').appendChild(bm);

        // ── WhatsApp button ──────────────────────────────────────────────────
        // Only rendered when the flat has a whatsapp_number set.
        // Placed in the footer alongside "View Details" so it's always visible
        // without obscuring the image. stopPropagation() prevents the card's
        // navigate() handler from firing when the link is clicked.
        if (flat.whatsapp_number) {
            const waNumber = flat.whatsapp_number.replace(/\D/g, ''); // strip any non-digits
            const waText   = encodeURIComponent(
                `Hi, I am interested in ${flat.flat_name} listed on Flat Finder Chennai. Please share more details.`
            );
            const waLink = document.createElement('a');
            waLink.className  = 'btn-whatsapp-card';
            waLink.href       = `https://wa.me/${waNumber}?text=${waText}`;
            waLink.target     = '_blank';
            waLink.rel        = 'noopener noreferrer';
            waLink.setAttribute('aria-label', `Chat on WhatsApp about ${flat.flat_name}`);
            waLink.innerHTML  = '💬 WhatsApp';
            waLink.addEventListener('click', (e) => e.stopPropagation());
            card.querySelector('.flat-card__footer').appendChild(waLink);
        }

        const navigate = () => { window.location.href = `/flat?id=${flat.id}`; };
        card.addEventListener('click', navigate);
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(); }
        });

        flatGrid.appendChild(card);
    });
}

// ── Price range slider ────────────────────────────────────────────────────────

function updateRangeFill() {
    const min  = 0;
    const max  = 25000;
    const low  = filterState.priceMin;
    const high = filterState.priceMax;
    const pct  = (v) => ((v - min) / (max - min)) * 100;
    rangeFill.style.left  = pct(low)  + '%';
    rangeFill.style.width = (pct(high) - pct(low)) + '%';
    priceRangeLabel.innerHTML =
        `<span>${formatPrice(low)}</span> – <span>${formatPrice(high)}</span> / month`;
}

function initPriceSlider() {
    updateRangeFill();

    priceMinEl.addEventListener('input', () => {
        let v = parseInt(priceMinEl.value, 10);
        if (v > filterState.priceMax - 500) v = filterState.priceMax - 500;
        priceMinEl.value       = v;
        filterState.priceMin   = v;
        updateRangeFill();
        applyAndRender();
    });

    priceMaxEl.addEventListener('input', () => {
        let v = parseInt(priceMaxEl.value, 10);
        if (v < filterState.priceMin + 500) v = filterState.priceMin + 500;
        priceMaxEl.value       = v;
        filterState.priceMax   = v;
        updateRangeFill();
        applyAndRender();
    });
}

// ── Gender pills ──────────────────────────────────────────────────────────────

function initGenderPills() {
    document.querySelectorAll('.gender-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            const g = pill.dataset.gender;
            if (filterState.genders.has(g)) {
                filterState.genders.delete(g);
                pill.classList.remove('active');
            } else {
                filterState.genders.add(g);
                pill.classList.add('active');
            }
            applyAndRender();
        });
    });
}

// ── Facilities checkboxes ─────────────────────────────────────────────────────

function initFacilityChecks() {
    document.querySelectorAll('.facilities-checks input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', () => {
            if (cb.checked) {
                filterState.facilities.add(cb.value);
            } else {
                filterState.facilities.delete(cb.value);
            }
            applyAndRender();
        });
    });
}

// ── Distance filter ───────────────────────────────────────────────────────────

function initDistanceFilter() {
    distanceFilter.addEventListener('change', () => {
        filterState.maxDistance = distanceFilter.value ? parseFloat(distanceFilter.value) : null;
        applyAndRender();
    });

    knownDistOnly.addEventListener('change', () => {
        filterState.knownDistOnly = knownDistOnly.checked;
        applyAndRender();
    });
}

// ── Search input ──────────────────────────────────────────────────────────────

function initSearch() {
    searchInput.addEventListener('input', () => {
        filterState.search = searchInput.value;
        applyAndRender();
    });
}

// ── Clear all filters ─────────────────────────────────────────────────────────

function clearAllFilters() {
    // Reset state
    filterState.search        = '';
    filterState.priceMin      = 0;
    filterState.priceMax      = 25000;
    filterState.genders       = new Set();
    filterState.facilities    = new Set();
    filterState.maxDistance   = null;
    filterState.knownDistOnly = false;

    // Reset DOM
    searchInput.value      = '';
    priceMinEl.value       = 0;
    priceMaxEl.value       = 25000;
    distanceFilter.value   = '';
    knownDistOnly.checked  = false;

    document.querySelectorAll('.gender-pill').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.facilities-checks input[type="checkbox"]')
        .forEach(cb => { cb.checked = false; });

    updateRangeFill();
    applyAndRender();
}

// ── Filter panel toggle ───────────────────────────────────────────────────────

function openFilterPanel() {
    panelOpen = true;
    filterPanelCollapse.classList.add('is-open');
    filterToggleBtn.setAttribute('aria-expanded', 'true');
    filterToggleBtn.classList.remove('has-active-filters'); // glow only when closed
}

function closeFilterPanel() {
    panelOpen = false;
    filterPanelCollapse.classList.remove('is-open');
    filterToggleBtn.setAttribute('aria-expanded', 'false');
    // Re-evaluate glow now that panel is closed
    updateActiveCount();
}

function toggleFilterPanel() {
    if (panelOpen) {
        closeFilterPanel();
    } else {
        openFilterPanel();
    }
}

// ── Load ──────────────────────────────────────────────────────────────────────

async function loadFlats() {
    try {
        // Append a timestamp to bust any browser-level HTTP cache
        allFlats = await window.apiFetch('/flats?t=' + Date.now());
        applyAndRender();
    } catch (err) {
        window.showError(`Failed to load flat listings: ${err.message}`, errorContainer);
    }
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────

// Inject the count span into the toggle button (keeps HTML clean)
filterToggleBtn.insertAdjacentHTML('beforeend',
    '<span class="toggle-count" style="display:none"></span>');

// Toggle button click
filterToggleBtn.addEventListener('click', toggleFilterPanel);

// ESC key closes the panel
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panelOpen) closeFilterPanel();
});

initSearch();
initPriceSlider();
initGenderPills();
initFacilityChecks();
initDistanceFilter();
clearFiltersBtn.addEventListener('click', clearAllFilters);

loadFlats();
