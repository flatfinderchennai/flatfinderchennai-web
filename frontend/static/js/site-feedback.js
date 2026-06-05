/**
 * site-feedback.js — Website experience feedback popup.
 *
 * - Shows after 3 minutes (180 000 ms) on the page.
 * - Only once per session (sessionStorage key "feedbackShown").
 * - Submits to POST /site-feedback.
 * - No external dependencies.
 */

(function () {
    'use strict';

    const SESSION_KEY   = 'feedbackShown';
    const DELAY_MS      = 180000; // 3 minutes

    // ── Detect which page we're on ──────────────────────────────────
    const page = window.location.pathname.includes('/flat') ? 'flat-detail' : 'listings';

    // ── Don't show if already shown this session ────────────────────
    if (sessionStorage.getItem(SESSION_KEY)) return;

    // ── Build popup HTML ────────────────────────────────────────────
    function buildPopup() {
        const overlay = document.createElement('div');
        overlay.id = 'sfOverlay';
        overlay.className = 'sf-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'sfHeading');

        overlay.innerHTML = `
            <div class="sf-card" id="sfCard">
                <button class="sf-close" id="sfClose" type="button" aria-label="Close feedback popup">✕</button>
                <h2 class="sf-heading" id="sfHeading">HOW WAS YOUR EXPERIENCE?</h2>
                <p class="sf-subtext">Help us improve Flat Finder Chennai</p>

                <div class="sf-stars" id="sfStars" role="group" aria-label="Star rating">
                    <span class="sf-star" data-val="1" role="button" tabindex="0" aria-label="1 star">★</span>
                    <span class="sf-star" data-val="2" role="button" tabindex="0" aria-label="2 stars">★</span>
                    <span class="sf-star" data-val="3" role="button" tabindex="0" aria-label="3 stars">★</span>
                    <span class="sf-star" data-val="4" role="button" tabindex="0" aria-label="4 stars">★</span>
                    <span class="sf-star" data-val="5" role="button" tabindex="0" aria-label="5 stars">★</span>
                </div>
                <p class="sf-star-error hidden" id="sfStarError">Please select a star rating.</p>

                <textarea
                    class="sf-textarea"
                    id="sfText"
                    placeholder="What did you like? What can we improve?"
                    maxlength="500"
                    rows="3"
                    aria-label="Optional feedback text"
                ></textarea>

                <button class="sf-submit" id="sfSubmit" type="button">SUBMIT FEEDBACK</button>
                <button class="sf-skip"   id="sfSkip"   type="button">Skip for now</button>
            </div>
        `;

        return overlay;
    }

    // ── Dismiss helpers ─────────────────────────────────────────────
    function dismiss(overlay) {
        overlay.classList.remove('sf-overlay--visible');
        // Wait for fade-out transition then remove
        overlay.addEventListener('transitionend', () => overlay.remove(), { once: true });
        sessionStorage.setItem(SESSION_KEY, '1');
    }

    // ── Star interaction ────────────────────────────────────────────
    let selectedRating = 0;

    function initStars(overlay) {
        const stars = overlay.querySelectorAll('.sf-star');
        stars.forEach(star => {
            const handler = () => {
                selectedRating = parseInt(star.dataset.val, 10);
                stars.forEach(s => {
                    s.classList.toggle('sf-star--active', parseInt(s.dataset.val, 10) <= selectedRating);
                });
                const err = overlay.querySelector('#sfStarError');
                if (err) err.classList.add('hidden');
            };
            star.addEventListener('click', handler);
            star.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); }
            });
        });
    }

    // ── Submit ──────────────────────────────────────────────────────
    async function handleSubmit(overlay) {
        if (!selectedRating) {
            const err = overlay.querySelector('#sfStarError');
            if (err) err.classList.remove('hidden');
            return;
        }

        const text    = (overlay.querySelector('#sfText').value || '').trim();
        const submitBtn = overlay.querySelector('#sfSubmit');
        submitBtn.disabled = true;
        submitBtn.textContent = 'SUBMITTING…';

        try {
            const res = await fetch('/site-feedback', {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ rating: selectedRating, feedback_text: text, page }),
            });
            // Accept both success and server errors — close regardless
            if (!res.ok) {
                console.warn('Site feedback submission returned', res.status);
            }
        } catch (e) {
            console.warn('Site feedback network error:', e);
        }

        dismiss(overlay);
    }

    // ── Show popup ──────────────────────────────────────────────────
    function showPopup() {
        // Re-check in case another tab set the flag
        if (sessionStorage.getItem(SESSION_KEY)) return;

        const overlay = buildPopup();
        document.body.appendChild(overlay);

        // Trigger enter animation on next frame
        requestAnimationFrame(() => {
            requestAnimationFrame(() => overlay.classList.add('sf-overlay--visible'));
        });

        initStars(overlay);

        overlay.querySelector('#sfClose').addEventListener('click',  () => dismiss(overlay));
        overlay.querySelector('#sfSkip').addEventListener('click',   () => dismiss(overlay));
        overlay.querySelector('#sfSubmit').addEventListener('click', () => handleSubmit(overlay));

        // Close on overlay background click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) dismiss(overlay);
        });

        // Close on Escape
        document.addEventListener('keydown', function escHandler(e) {
            if (e.key === 'Escape') {
                document.removeEventListener('keydown', escHandler);
                dismiss(overlay);
            }
        });
    }

    // ── Schedule ────────────────────────────────────────────────────
    setTimeout(showPopup, DELAY_MS);

})();
