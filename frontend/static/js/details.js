/**
 * details.js — Flat detail page logic.
 * Depends on window.apiFetch, window.showError, window.statusBadge,
 * window.requireLogin, window.validate from utils.js.
 */

// ── DOM References ────────────────────────────────────────────────────────────

const errorContainer       = document.getElementById('errorContainer');
const notFoundMessage      = document.getElementById('notFoundMessage');
const flatDetailSection    = document.getElementById('flatDetailSection');
const feedbackSection      = document.getElementById('feedbackSection');

const carouselTrack        = document.getElementById('carouselTrack');
const carouselDots         = document.getElementById('carouselDots');
const prevBtn              = document.getElementById('prevBtn');
const nextBtn              = document.getElementById('nextBtn');
const heroCarousel         = document.getElementById('heroCarousel');

const flatName             = document.getElementById('flatName');
const flatStatusBadge      = document.getElementById('flatStatusBadge');
const flatLocation         = document.getElementById('flatLocation');
const flatPrice            = document.getElementById('flatPrice');
const flatTotalRooms       = document.getElementById('flatTotalRooms');
const flatAvailableRooms   = document.getElementById('flatAvailableRooms');
const flatFacilitiesEl     = document.getElementById('flatFacilities');

const occupiedMessage      = document.getElementById('occupiedMessage');
const interestedBtn        = document.getElementById('interestedBtn');
const interestForm         = document.getElementById('interestForm');
const interestConfirmation = document.getElementById('interestConfirmation');
const interestFormError    = document.getElementById('interestFormError');
const interestNameInput    = document.getElementById('interestName');
const interestContactInput = document.getElementById('interestContact');
const interestNameError    = document.getElementById('interestNameError');
const interestContactError = document.getElementById('interestContactError');

const avgRatingDisplay     = document.getElementById('avgRatingDisplay');
const starsDisplay         = document.getElementById('starsDisplay');
const avgNumber            = document.getElementById('avgNumber');
const avgLabel             = document.getElementById('avgLabel');
const averageRatingEl      = document.getElementById('averageRating');
const feedbackList         = document.getElementById('feedbackList');

// ── Wishlist helpers ──────────────────────────────────────────────────────────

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

let _toastTimer = null;
function showToast(msg) {
    let toast = document.getElementById('saveToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'saveToast';
        toast.className = 'save-toast';
        document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('visible');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => toast.classList.remove('visible'), 2000);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function isValidUrl(url) {
    if (!url) return false;
    if (url.startsWith('/') || url.startsWith('./')) return true; // local paths
    try {
        const p = new URL(url);
        return p.protocol === 'http:' || p.protocol === 'https:';
    } catch { return false; }
}

function computeAverage(values) {
    if (!values.length) return '0.0';
    return (values.reduce((a, v) => a + v, 0) / values.length).toFixed(1);
}

function buildStars(avg) {
    const full  = Math.floor(avg);
    const half  = avg - full >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}

// ── Carousel ──────────────────────────────────────────────────────────────────

let currentSlide = 0;
let totalSlides  = 0;
let autoTimer    = null;

function buildCarousel(images) {
    totalSlides = images.length;

    images.forEach((src, i) => {
        const slide = document.createElement('div');
        slide.className = 'carousel-slide';

        if (isValidUrl(src)) {
            const img = document.createElement('img');
            img.src = src;
            img.alt = `Flat photo ${i + 1}`;
            img.loading = i === 0 ? 'eager' : 'lazy';
            slide.appendChild(img);
        } else {
            const ph = document.createElement('div');
            ph.className = 'placeholder';
            ph.textContent = '🏠';
            slide.appendChild(ph);
        }

        carouselTrack.appendChild(slide);

        // Dot
        const dot = document.createElement('button');
        dot.className = 'carousel-dot' + (i === 0 ? ' active' : '');
        dot.setAttribute('aria-label', `Go to image ${i + 1}`);
        dot.addEventListener('click', () => goToSlide(i));
        carouselDots.appendChild(dot);
    });

    // Hide arrows / dots if only one image
    if (totalSlides <= 1) {
        prevBtn.style.display = 'none';
        nextBtn.style.display = 'none';
        carouselDots.style.display = 'none';
    } else {
        prevBtn.addEventListener('click', () => { goToSlide((currentSlide - 1 + totalSlides) % totalSlides); });
        nextBtn.addEventListener('click', () => { goToSlide((currentSlide + 1) % totalSlides); });
        startAutoAdvance();
        heroCarousel.addEventListener('mouseenter', stopAutoAdvance);
        heroCarousel.addEventListener('mouseleave', startAutoAdvance);
    }
}

function goToSlide(index) {
    currentSlide = index;
    carouselTrack.style.transform = `translateX(-${index * 100}%)`;
    carouselDots.querySelectorAll('.carousel-dot').forEach((d, i) => {
        d.classList.toggle('active', i === index);
    });
}

function startAutoAdvance() {
    stopAutoAdvance();
    autoTimer = setInterval(() => goToSlide((currentSlide + 1) % totalSlides), 4000);
}

function stopAutoAdvance() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
}

// ── Rendering ─────────────────────────────────────────────────────────────────

function renderFlatDetail(flat) {
    // Build image list — support comma-separated image_url or single URL
    let images = [];
    if (flat.image_url) {
        images = flat.image_url.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (images.length === 0) images = [''];  // placeholder slide

    buildCarousel(images);

    // Flat name in hero overlay
    flatName.textContent = flat.flat_name;

    // Status badge
    flatStatusBadge.innerHTML = window.statusBadge(flat.status);

    // Stats
    flatLocation.textContent       = flat.location;
    flatPrice.textContent          = `₹${Number(flat.price).toLocaleString('en-IN')}`;
    flatTotalRooms.textContent     = flat.total_rooms;
    flatAvailableRooms.textContent = flat.available_rooms;

    // Facilities as chips
    const facilities = (flat.facilities || '').split(',').map(s => s.trim()).filter(Boolean);
    if (facilities.length) {
        facilities.forEach(f => {
            const chip = document.createElement('span');
            chip.className = 'facility-chip';
            chip.textContent = f;
            flatFacilitiesEl.appendChild(chip);
        });
    } else {
        flatFacilitiesEl.innerHTML = '<span style="color:var(--muted);font-size:0.85rem">Not specified</span>';
    }

    // ── Bookmark button (status badge row) ──────────────────────────────────
    const bmBtn = document.getElementById('detailBookmarkBtn');
    if (bmBtn) {
        const updateBmBtn = (saved) => {
            bmBtn.innerHTML = (saved ? '★' : '☆') + ' ' + (saved ? 'Saved' : 'Save');
            bmBtn.classList.toggle('saved', saved);
        };
        updateBmBtn(isSaved(flat.id));
        bmBtn.addEventListener('click', async () => {
            const res = await fetch('/auth/me', { credentials: 'include' });
            if (!res.ok) {
                showToast('Login to save flats');
                return;
            }
            const nowSaved = toggleSaved(flat.id);
            updateBmBtn(nowSaved);
            showToast(nowSaved ? 'Added to saved flats' : 'Removed from saved flats');
        });
    }

    // ── WhatsApp section ─────────────────────────────────────────────────────
    // Always renders — active link when number exists, disabled state when not.
    const waBtnWrap = document.getElementById('whatsappBtnWrap');
    if (waBtnWrap) {
        if (flat.whatsapp_number) {
            // Strip any non-digit characters (spaces, +, dashes) so wa.me gets
            // a clean international number e.g. 919876543210
            const waNumber = flat.whatsapp_number.replace(/\D/g, '');
            const waText   = encodeURIComponent(
                `Hi, I am interested in ${flat.flat_name} listed on Flat Finder Chennai. Please share more details.`
            );
            waBtnWrap.innerHTML = `
                <a class="btn-whatsapp"
                   href="https://wa.me/${waNumber}?text=${waText}"
                   target="_blank"
                   rel="noopener noreferrer"
                   aria-label="Chat on WhatsApp about ${escapeHtml(flat.flat_name)}">
                    💬 Chat on WhatsApp
                </a>
            `;
        } else {
            waBtnWrap.innerHTML = `
                <span class="btn-whatsapp--unavailable"
                      aria-label="WhatsApp contact not available for this listing">
                    💬 WhatsApp Contact Unavailable
                </span>
            `;
        }
    }

    // Occupied state
    if (flat.status === 'Occupied') {
        interestedBtn.disabled = true;
        interestedBtn.classList.add('btn--occupied');
        occupiedMessage.classList.remove('hidden');
    }

    flatDetailSection.classList.remove('hidden');
}

function renderFeedback(feedbackItems) {
    feedbackSection.classList.remove('hidden');

    if (!feedbackItems.length) {
        averageRatingEl.textContent = 'No ratings yet.';
        feedbackList.innerHTML = '<p class="no-results">No feedback has been submitted for this flat yet.</p>';
        return;
    }

    const ratings = feedbackItems.map(f => Number(f.ratings));
    const avg = computeAverage(ratings);

    // Show star display
    avgRatingDisplay.style.display = 'flex';
    starsDisplay.textContent = buildStars(parseFloat(avg));
    avgNumber.textContent    = avg;
    avgLabel.textContent     = `/ 5 (${feedbackItems.length} review${feedbackItems.length !== 1 ? 's' : ''})`;
    averageRatingEl.style.display = 'none';

    feedbackItems.forEach(item => {
        const card = document.createElement('article');
        card.className = 'feedback-card';
        const stars = '★'.repeat(Math.round(item.ratings)) + '☆'.repeat(5 - Math.round(item.ratings));
        const alreadyFlagged = !!item.is_flagged;
        card.innerHTML = `
            <div class="feedback-card__header">
                <span class="feedback-card__author">${escapeHtml(item.userName)}</span>
                <div style="display:flex;align-items:center;gap:0.6rem;">
                    <span class="feedback-card__stars">${stars}</span>
                    <button
                        class="flag-btn${alreadyFlagged ? ' flagged' : ''}"
                        data-id="${item.id}"
                        type="button"
                        ${alreadyFlagged ? 'disabled' : ''}
                        aria-label="Flag review"
                    >${alreadyFlagged ? '🚩 Flagged' : '🚩 Flag'}</button>
                </div>
            </div>
            <p class="feedback-card__text">${escapeHtml(item.feedback_text)}</p>
        `;

        // Wire flag button
        const flagBtn = card.querySelector('.flag-btn');
        if (flagBtn && !alreadyFlagged) {
            flagBtn.addEventListener('click', async () => {
                try {
                    const res = await fetch(`/feedback/${item.id}/flag`, { method: 'PUT' });
                    if (res.ok) {
                        flagBtn.textContent = '🚩 Flagged';
                        flagBtn.disabled = true;
                        flagBtn.classList.add('flagged');
                        showToast('Review flagged for admin review');
                    }
                } catch (_) {
                    showToast('Failed to flag review');
                }
            });
        }

        feedbackList.appendChild(card);
    });
}

// ── Interest state helpers ────────────────────────────────────────────────────

/**
 * Apply the "already interested" state to the interest section.
 * Hides the button and shows the confirmation banner so the user
 * sees the same UI whether they submitted this session or a previous one.
 */
function markAlreadyInterested() {
    interestedBtn.classList.add('hidden');
    interestForm.classList.add('hidden');
    interestConfirmation.classList.remove('hidden');
}

// ── Interest Form ─────────────────────────────────────────────────────────────

function clearInterestErrors() {
    interestNameError.textContent    = '';
    interestContactError.textContent = '';
    interestNameInput.classList.remove('is-invalid');
    interestContactInput.classList.remove('is-invalid');
    interestFormError.innerHTML      = '';
}

async function handleInterestedClick() {
    const user = await window.requireLogin();
    if (!user) return;
    interestedBtn.classList.add('hidden');
    interestForm.classList.remove('hidden');
    interestNameInput.focus();
}

async function handleInterestSubmit(e, flatId) {
    e.preventDefault();
    clearInterestErrors();

    const name    = interestNameInput.value;
    const contact = interestContactInput.value;

    const { valid, errors } = window.validate([
        { name: 'name',    value: name,    rules: { required: true } },
        { name: 'contact', value: contact, rules: { required: true, phone: true } },
    ]);

    if (!valid) {
        if (errors.name)    { interestNameError.textContent    = errors.name;    interestNameInput.classList.add('is-invalid'); }
        if (errors.contact) { interestContactError.textContent = errors.contact; interestContactInput.classList.add('is-invalid'); }
        return;
    }

    try {
        await window.apiFetch('/interest', {
            method: 'POST',
            body: JSON.stringify({ flat_id: flatId, name: name.trim(), contact: contact.trim() }),
        });
        interestForm.classList.add('hidden');
        interestConfirmation.classList.remove('hidden');
    } catch (err) {
        // 409 means the server already has a record for this user+flat.
        // Treat it as success — show the confirmation and hide the form.
        if (err.message && err.message.includes('409')) {
            markAlreadyInterested();
            return;
        }
        window.showError(err.message, interestFormError);
    }
}

// ── Feedback loader (standalone, called after submit to refresh list) ─────────

async function loadFeedback(flatId) {
    try {
        const feedbackItems = await window.apiFetch(`/feedback/${flatId}`);
        // Clear and re-render the list + average
        feedbackList.innerHTML = '';
        avgRatingDisplay.style.display = 'none';
        averageRatingEl.style.display  = '';
        renderFeedback(feedbackItems);
    } catch (_) {
        // silently ignore refresh errors
    }
}

// ── Star picker interaction ───────────────────────────────────────────────────

function initStarPicker() {
    const stars = document.querySelectorAll('#starPicker .star');
    const input = document.getElementById('selectedRating');
    if (!stars.length || !input) return;

    stars.forEach(star => {
        star.addEventListener('mouseover', () => {
            const val = +star.dataset.val;
            stars.forEach(s => s.classList.toggle('active', +s.dataset.val <= val));
        });
        star.addEventListener('mouseout', () => {
            const val = +input.value;
            stars.forEach(s => s.classList.toggle('active', +s.dataset.val <= val));
        });
        star.addEventListener('click', () => {
            input.value = star.dataset.val;
            stars.forEach(s => s.classList.toggle('active', +s.dataset.val <= +star.dataset.val));
        });
    });
}

// ── Show/hide form based on login state ──────────────────────────────────────

function initReviewForm(flatId) {
    fetch('/auth/me', { credentials: 'include' })
        .then(r => {
            if (r.ok) return r.json();
            throw new Error('not logged in');
        })
        .then(user => {
            // Pre-fill name if the session carries a username
            const nameInput = document.getElementById('reviewName');
            if (nameInput && (user.username || user.full_name)) {
                nameInput.value = user.username || user.full_name;
            }
            const wrapper = document.getElementById('reviewFormWrapper');
            if (wrapper) wrapper.style.display = 'block';
            initStarPicker();
            initSubmitReview(flatId);
        })
        .catch(() => {
            const nudge = document.getElementById('loginNudge');
            if (nudge) nudge.style.display = 'block';
        });
}

// ── Submit handler ────────────────────────────────────────────────────────────

function showReviewError(msg) {
    const box = document.getElementById('reviewError');
    if (box) { box.textContent = msg; box.style.display = 'block'; }
    const btn = document.getElementById('submitReviewBtn');
    if (btn) { btn.disabled = false; btn.textContent = 'SUBMIT REVIEW'; }
}

function initSubmitReview(flatId) {
    const btn = document.getElementById('submitReviewBtn');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        const userName     = (document.getElementById('reviewName').value || '').trim();
        const ratings      = +document.getElementById('selectedRating').value;
        const feedbackText = (document.getElementById('reviewText').value || '').trim();
        const errBox       = document.getElementById('reviewError');
        const successBox   = document.getElementById('reviewSuccess');

        if (errBox)     errBox.style.display     = 'none';
        if (successBox) successBox.style.display = 'none';

        if (!userName)     return showReviewError('Please enter your name.');
        if (!ratings)      return showReviewError('Please select a star rating.');
        if (!feedbackText) return showReviewError('Please write your review.');

        btn.disabled    = true;
        btn.textContent = 'SUBMITTING...';

        try {
            const res = await fetch('/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    flat_id:       Number(flatId),
                    userName:      userName,
                    ratings:       ratings,
                    feedback_text: feedbackText,
                }),
            });

            if (res.status === 401) return showReviewError('You must be logged in to leave a review.');
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                return showReviewError(data.error || 'Submission failed.');
            }

            // Success — show message, clear form, refresh feedback list
            if (successBox) successBox.style.display = 'block';
            document.getElementById('reviewName').value    = '';
            document.getElementById('reviewText').value    = '';
            document.getElementById('selectedRating').value = '0';
            document.querySelectorAll('#starPicker .star').forEach(s => s.classList.remove('active'));
            await loadFeedback(flatId);

        } catch (e) {
            showReviewError('Network error. Please try again.');
        } finally {
            btn.disabled    = false;
            btn.textContent = 'SUBMIT REVIEW';
        }
    });
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
    const params = new URLSearchParams(window.location.search);
    const flatId = params.get('id');

    if (!flatId) { notFoundMessage.classList.remove('hidden'); return; }

    try {
        const [flat, feedbackItems] = await Promise.all([
            window.apiFetch(`/flats/${flatId}`),
            window.apiFetch(`/feedback/${flatId}`).catch(() => []),
        ]);

        renderFlatDetail(flat);
        renderFeedback(feedbackItems);

        // Check whether the current user has already expressed interest.
        // This call is made after rendering so the button exists in the DOM.
        // If the user is not logged in the endpoint returns 401 — we catch
        // that silently and leave the button in its default state.
        const interestCheck = await window.apiFetch(`/interest/check?flat_id=${flatId}`)
            .catch(() => null);
        if (interestCheck && interestCheck.interested) {
            markAlreadyInterested();
        } else {
            // Only wire the click handler when the user hasn't already submitted.
            interestedBtn.addEventListener('click', handleInterestedClick);
        }

        interestForm.addEventListener('submit', (e) => handleInterestSubmit(e, Number(flatId)));

        // Initialise review form (shows form if logged in, nudge if not)
        initReviewForm(Number(flatId));

    } catch (err) {
        if (err.message && (err.message.includes('404') || err.message.toLowerCase().includes('not found'))) {
            notFoundMessage.classList.remove('hidden');
        } else {
            window.showError(`Failed to load flat details: ${err.message}`, errorContainer);
        }
    }
}

init();
