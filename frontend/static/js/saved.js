/**
 * saved.js — My Saved Flats page logic for Flat Finder Chennai.
 *
 * On load:
 *   1. Checks login via GET /auth/me — redirects to /login if guest
 *   2. Reads "savedFlats" array from localStorage
 *   3. If empty → shows empty state
 *   4. If has IDs → fetches each flat via GET /flats/<id> and renders cards
 *   5. Each card has a ★ bookmark button; clicking it unsaves and removes the card
 */

(function () {
    'use strict';

    // ── Constants ─────────────────────────────────────────────────────────────

    const SAVED_KEY = 'savedFlats';

    // ── DOM refs ──────────────────────────────────────────────────────────────

    const savedGrid      = document.getElementById('savedGrid');
    const savedCount     = document.getElementById('savedCount');
    const errorContainer = document.getElementById('errorContainer');

    // ── localStorage helpers ──────────────────────────────────────────────────

    function getSavedIds() {
        try { return JSON.parse(localStorage.getItem(SAVED_KEY)) || []; }
        catch { return []; }
    }

    function removeSavedId(id) {
        const ids = getSavedIds().filter(x => x !== Number(id));
        localStorage.setItem(SAVED_KEY, JSON.stringify(ids));
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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

    function updateCount() {
        const n = savedGrid.querySelectorAll('.flat-card').length;
        savedCount.textContent = n === 0 ? '' : `${n} flat${n !== 1 ? 's' : ''} saved`;
    }

    // ── Empty state ───────────────────────────────────────────────────────────

    function showEmptyState() {
        savedGrid.innerHTML = `
            <div class="saved-empty" style="grid-column:1/-1">
                <div class="saved-empty__icon">⭐</div>
                <p class="saved-empty__text">
                    No saved flats yet — browse listings and bookmark your favourites
                </p>
                <a href="/" class="btn btn--primary">Browse Listings</a>
            </div>
        `;
        savedCount.textContent = '';
    }

    // ── Render a single saved flat card ──────────────────────────────────────

    function renderCard(flat) {
        const card = document.createElement('article');
        card.className = 'flat-card';
        card.dataset.id = flat.id;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', `View details for ${flat.flat_name}`);

        const imgSrc  = flat.image_url ? flat.image_url.split(',')[0].trim() : '';
        const imgHtml = isValidUrl(imgSrc)
            ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(flat.flat_name)}" loading="lazy" />`
            : `<div class="flat-card__img-placeholder">🏠</div>`;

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
            </div>
            <div class="flat-card__footer">
                <span class="btn btn--outline">View Details →</span>
            </div>
        `;

        // Bookmark button — always ★ (already saved)
        const bm = document.createElement('button');
        bm.className = 'bookmark-btn saved';
        bm.setAttribute('type', 'button');
        bm.setAttribute('aria-label', 'Remove from saved');
        bm.textContent = '★';
        bm.addEventListener('click', (e) => {
            e.stopPropagation();
            removeSavedId(flat.id);
            // Fade-out animation then remove
            card.classList.add('removing');
            card.addEventListener('transitionend', () => {
                card.remove();
                updateCount();
                if (savedGrid.querySelectorAll('.flat-card').length === 0) showEmptyState();
            }, { once: true });
        });
        card.querySelector('.flat-card__img-wrap').appendChild(bm);

        // Navigate on card click
        const navigate = () => { window.location.href = `/flat?id=${flat.id}`; };
        card.addEventListener('click', navigate);
        card.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); navigate(); }
        });

        return card;
    }

    // ── Main init ─────────────────────────────────────────────────────────────

    async function init() {
        // 1. Require login — redirect guests to /login
        const authRes = await fetch('/auth/me', { credentials: 'include' });
        if (!authRes.ok) {
            window.location.href = '/login';
            return;
        }

        // 2. Read saved IDs from localStorage
        const ids = getSavedIds();

        if (ids.length === 0) {
            showEmptyState();
            return;
        }

        // 3. Fetch each flat in parallel, skip 404s gracefully
        const results = await Promise.allSettled(
            ids.map(id => fetch(`/flats/${id}`, { credentials: 'include' })
                .then(r => r.ok ? r.json() : null))
        );

        const flats = results
            .filter(r => r.status === 'fulfilled' && r.value)
            .map(r => r.value);

        if (flats.length === 0) {
            showEmptyState();
            return;
        }

        // 4. Render cards
        flats.forEach(flat => savedGrid.appendChild(renderCard(flat)));
        updateCount();
    }

    init();

})();
