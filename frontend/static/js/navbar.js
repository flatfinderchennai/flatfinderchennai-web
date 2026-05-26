/**
 * navbar.js — Profile icon + dropdown logic for Flat Finder Chennai.
 *
 * Runs on every page. On load:
 *   1. Calls GET /auth/me
 *   2. If logged in → shows profile icon + username, hides guest links
 *   3. If not logged in → shows guest links (Login / Register), hides profile section
 *
 * Dropdown contains: account details, My Saved Flats link, Logout button.
 *
 * Expected HTML in every navbar:
 *   <div class="navbar__guest">   ... Login / Register links ... </div>
 *   <div class="navbar__profile" id="navProfile">
 *       <span class="nav-avatar"  id="navAvatar"></span>
 *       <span class="nav-username" id="navUsername"></span>
 *       <div class="nav-dropdown" id="navDropdown"> ... </div>
 *   </div>
 */

(function () {
    'use strict';

    // ── Helpers ───────────────────────────────────────────────────────────────

    function truncate(str, max) {
        if (!str) return '';
        return str.length > max ? str.slice(0, max) + '…' : str;
    }

    function formatMemberSince(isoString) {
        if (!isoString) return '';
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return '';
        return 'Member since ' + d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }

    // ── DOM refs ──────────────────────────────────────────────────────────────

    const guestSection   = document.querySelector('.navbar__guest');
    const profileSection = document.getElementById('navProfile');

    if (!profileSection) return; // navbar snippet not present on this page

    const navAvatar   = document.getElementById('navAvatar');
    const navUsername = document.getElementById('navUsername');
    const navDropdown = document.getElementById('navDropdown');

    // Dropdown content slots
    const ddName      = document.getElementById('ddName');
    const ddEmail     = document.getElementById('ddEmail');
    const ddContact   = document.getElementById('ddContact');
    const ddMember    = document.getElementById('ddMember');
    const ddLogoutBtn = document.getElementById('ddLogoutBtn');

    // ── Dropdown open / close ─────────────────────────────────────────────────

    let dropdownOpen = false;

    function openDropdown() {
        dropdownOpen = true;
        navDropdown.classList.add('is-open');
        profileSection.setAttribute('aria-expanded', 'true');
    }

    function closeDropdown() {
        dropdownOpen = false;
        navDropdown.classList.remove('is-open');
        profileSection.setAttribute('aria-expanded', 'false');
    }

    function toggleDropdown() {
        if (dropdownOpen) closeDropdown(); else openDropdown();
    }

    // Close on outside click
    document.addEventListener('click', (e) => {
        if (dropdownOpen && !profileSection.contains(e.target)) closeDropdown();
    });

    // Close on ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && dropdownOpen) closeDropdown();
    });

    profileSection.addEventListener('click', (e) => {
        // Don't toggle if the click was on the logout button or a link inside
        if (e.target.closest('.nav-dropdown__logout') || e.target.closest('.nav-dropdown__link')) return;
        toggleDropdown();
    });

    // ── Logout ────────────────────────────────────────────────────────────────

    if (ddLogoutBtn) {
        ddLogoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/auth/logout', { method: 'POST', credentials: 'include' });
            } catch (_) { /* ignore network errors — redirect anyway */ }
            window.location.href = '/login';
        });
    }

    // ── Populate profile UI ───────────────────────────────────────────────────

    function showProfile(user) {
        // Avatar: first letter of username
        const initial = (user.username || '?').charAt(0).toUpperCase();
        navAvatar.textContent  = initial;
        navUsername.textContent = truncate(user.username || '', 12);

        // Dropdown details
        if (ddName)    ddName.textContent    = user.username  || '—';
        if (ddEmail)   ddEmail.textContent   = user.email     || '—';
        if (ddContact) ddContact.textContent = user.contactNo || '—';
        if (ddMember)  ddMember.textContent  = formatMemberSince(user.created_at);

        // Show profile, hide guest links
        profileSection.style.display = 'flex';
        if (guestSection) guestSection.style.display = 'none';
    }

    function showGuest() {
        profileSection.style.display = 'none';
        if (guestSection) guestSection.style.display = 'flex';
    }

    // ── Init: check session ───────────────────────────────────────────────────

    (async function init() {
        try {
            const res = await fetch('/auth/me', { credentials: 'include' });
            if (res.ok) {
                const user = await res.json();
                showProfile(user);
            } else {
                showGuest();
            }
        } catch (_) {
            showGuest();
        }
    })();

})();
