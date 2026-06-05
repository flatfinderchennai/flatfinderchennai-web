/**
 * details.js — Flat detail page logic.
 * Depends on window.apiFetch, window.showError, window.statusBadge,
 * window.requireLogin, window.validate from utils.js.
 */

// ── DOM References ────────────────────────────────────────────────────────────

const errorContainer       = document.getElementById('errorContainer');
const notFoundMessage      = document.getElementById('notFoundMessage');
const flatDetailSection    = document.getElementById('flatDetailSection');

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

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
    const params = new URLSearchParams(window.location.search);
    const flatId = params.get('id');

    if (!flatId) { notFoundMessage.classList.remove('hidden'); return; }

    try {
        const flat = await window.apiFetch(`/flats/${flatId}`);

        renderFlatDetail(flat);

        // Check whether the current user has already expressed interest.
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

    } catch (err) {
        if (err.message && (err.message.includes('404') || err.message.toLowerCase().includes('not found'))) {
            notFoundMessage.classList.remove('hidden');
        } else {
            window.showError(`Failed to load flat details: ${err.message}`, errorContainer);
        }
    }
}

init();
