/**
 * AUCTION ENGINE - PAGE ENTRY: INDEX (Minimal Luxury Curated Homepage)
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/index.css';

import { AureliaApp } from '../core/state.js';
import { showToast, showConfirmModal, getLotStatus } from '../core/utils.js';
import { normalizeCategorySlug } from '../core/categories.js';
import { sortRoomsDefault } from '../core/room-sort.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { renderLotCard, isAdminUser, updateLotCardTimers } from '../components/lot-card.js';

const SHOWCASE_LIMIT = 6;
const NEWSLETTER_STORAGE_KEY = 'AE_NEWSLETTER_SUBSCRIBERS_V1';
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const RELEVANT_EVENTS = new Set([
  'ROOM_CREATED',
  'ROOM_UPDATED',
  'ROOM_DELETED',
  'AUCTION_STARTED',
  'AUCTION_SETTLED',
  'BID_PLACED',
  'WATCHLIST_UPDATED',
  'USER_SWITCHED',
  'USER_LOGGED_OUT',
  'STORAGE_RESET',
  'SERVER_SYNC'
]);

function initPageShell() {
  try { if (typeof renderHeader === 'function') renderHeader(); } catch (e) { console.error('Header init:', e); }
  try { if (typeof renderFooter === 'function') renderFooter(); } catch (e) { console.error('Footer init:', e); }
  try { if (typeof renderModals === 'function') renderModals(); } catch (e) { console.error('Modals init:', e); }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPageShell);
} else {
  initPageShell();
}

// Guest-friendly direct room link forwarding (e.g. index.html?room=123456)
(function () {
  try {
    let params = new URLSearchParams(window.location.search);
    let roomParam = params.get('room');
    if (roomParam) {
      window.location.replace('live-room.html?room=' + encodeURIComponent(roomParam));
    }
  } catch (e) {}
})();

// Homepage Curated Showcase + Pre-Footer Early Alert
(function () {
  let store = window.AureliaApp || window.AuctionStore;
  if (!store) return;

  let activeTab = null;
  let cachedPublicRooms = [];

  function getRoomLikesCount(room) {
    if (!room) return 0;
    let likedLen = Array.isArray(room.likedBy) ? room.likedBy.length : 0;
    if (room.isNewCreated) return likedLen;
    if (typeof room.baseLikes === 'number' && !Number.isNaN(room.baseLikes)) {
      return room.baseLikes + likedLen;
    }
    return typeof room.likesCount === 'number' && !Number.isNaN(room.likesCount)
      ? room.likesCount
      : likedLen;
  }

  function getPublicRooms() {
    let allRooms = store.getRooms() || [];
    return allRooms.filter(function (r) {
      return r && r.status !== 'REJECTED' && r.status !== 'PENDING_APPROVAL';
    });
  }

  function updateCategoryCounts(publicRooms) {
    let counts = {};
    publicRooms.forEach(function (r) {
      if (r.category) {
        let slug = normalizeCategorySlug(r.category);
        counts[slug] = (counts[slug] || 0) + 1;
      }
    });
    document.querySelectorAll('[data-cat-count]').forEach(function (el) {
      let cat = el.getAttribute('data-cat-count');
      el.textContent = (counts[cat] || 0) + ' phiên';
    });
  }

  function syncShowcaseTabButtons() {
    document.querySelectorAll('#home-showcase-tabs [data-showcase-tab]').forEach(function (btn) {
      let isMatch = btn.getAttribute('data-showcase-tab') === activeTab;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
  }

  function renderHomeShowcase() {
    let publicRooms = getPublicRooms();
    cachedPublicRooms = publicRooms;
    updateCategoryCounts(publicRooms);

    let liveRooms = [];
    let waitingRooms = [];
    publicRooms.forEach(function (r) {
      let st = typeof getLotStatus === 'function' ? getLotStatus(r) : r.status;
      if (st === 'LIVE') liveRooms.push(r);
      else if (st === 'WAITING') waitingRooms.push(r);
    });

    // Update total count on header link
    let totalEl = document.getElementById('home-total-rooms-count');
    if (totalEl) totalEl.textContent = String(publicRooms.length);

    // Smart initial tab: LIVE when available, otherwise WAITING
    if (!activeTab) {
      activeTab = liveRooms.length > 0 ? 'LIVE' : 'WAITING';
    }
    syncShowcaseTabButtons();

    let selectedRooms = [];
    if (activeTab === 'LIVE') {
      selectedRooms = sortRoomsDefault(liveRooms, { getLotStatus: getLotStatus }).slice(0, SHOWCASE_LIMIT);
    } else if (activeTab === 'WAITING') {
      selectedRooms = sortRoomsDefault(waitingRooms, { getLotStatus: getLotStatus }).slice(0, SHOWCASE_LIMIT);
    } else {
      selectedRooms = publicRooms
        .slice()
        .sort(function (a, b) {
          let diff = getRoomLikesCount(b) - getRoomLikesCount(a);
          if (diff !== 0) return diff;
          return (b.currentPrice || b.startPrice || 0) - (a.currentPrice || a.startPrice || 0);
        })
        .slice(0, SHOWCASE_LIMIT);
    }

    let grid = document.getElementById('home-showcase-grid');
    let empty = document.getElementById('home-showcase-empty');
    let emptyTitle = document.getElementById('home-showcase-empty-title');
    let emptyDesc = document.getElementById('home-showcase-empty-desc');
    let switchWaitingBtn = document.getElementById('btn-showcase-switch-waiting');
    let footerWrap = document.getElementById('home-showcase-footer');
    if (!grid) return;

    if (selectedRooms.length === 0) {
      grid.innerHTML = '';
      if (empty) {
        empty.hidden = false;
        if (activeTab === 'LIVE') {
          if (emptyTitle) emptyTitle.textContent = 'Hiện chưa có phiên nào đang mở trực tiếp';
          if (emptyDesc) emptyDesc.textContent = 'Bạn có thể xem trước các lô hàng sắp mở sàn để nộp ký quỹ Escrow 15% sớm.';
          if (switchWaitingBtn) switchWaitingBtn.hidden = waitingRooms.length === 0;
        } else {
          if (emptyTitle) emptyTitle.textContent = 'Chưa có phiên phù hợp trong mục này';
          if (emptyDesc) emptyDesc.textContent = 'Hãy chuyển sang trang Khám Phá & Bộ Lọc để xem toàn bộ phiên đấu giá trên sàn.';
          if (switchWaitingBtn) switchWaitingBtn.hidden = true;
        }
      }
      if (footerWrap) footerWrap.hidden = false;
      return;
    }

    if (empty) empty.hidden = true;
    let watchlist = store.getWatchlist ? store.getWatchlist() : [];
    let currentUser = store.getCurrentUser ? store.getCurrentUser() : null;
    let isAdmin = isAdminUser(currentUser);

    grid.innerHTML = selectedRooms
      .map(function (r) {
        return renderLotCard(r, { store: store, watchlist: watchlist, isAdmin: isAdmin });
      })
      .join('');

    if (footerWrap) {
      footerWrap.hidden = publicRooms.length <= SHOWCASE_LIMIT;
    }
  }

  // Tab bindings
  document.querySelectorAll('#home-showcase-tabs [data-showcase-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeTab = btn.getAttribute('data-showcase-tab') || 'WAITING';
      renderHomeShowcase();
    });
  });

  let switchWaitingBtn = document.getElementById('btn-showcase-switch-waiting');
  if (switchWaitingBtn) {
    switchWaitingBtn.addEventListener('click', function () {
      activeTab = 'WAITING';
      renderHomeShowcase();
    });
  }

  // Efficient 1s timer update using cached public rooms
  setInterval(function () {
    if (!cachedPublicRooms.length) return;
    if (!document.querySelector('#home-showcase-grid .lot-card')) return;
    updateLotCardTimers(cachedPublicRooms, store);
  }, 1000);

  // Admin Quick Delete Room Handler
  window.adminQuickDeleteRoom = async function (roomId, title) {
    let label = title || roomId;
    let ok = await showConfirmModal({
      title: 'Xóa vĩnh viễn phiên đấu giá',
      message:
        'Bạn có chắc chắn muốn xóa vĩnh viễn phiên đấu giá "' +
        label +
        '" khỏi hệ thống không? Hành động này không thể hoàn tác.',
      confirmText: 'Xóa vĩnh viễn',
      cancelText: 'Hủy bỏ',
      variant: 'danger'
    });
    if (!ok) return;
    if (store.deleteRoom(roomId)) {
      showToast('Đã xóa phiên', 'Đã xóa thành công phiên đấu giá "' + label + '" khỏi sàn.', 'success');
      renderHomeShowcase();
    }
  };

  // Watchlist Heart Toggle Handler
  window.toggleHeart = function (roomId, btn) {
    let user = store.getCurrentUser();
    if (!user) {
      if (window.openAuthModal) window.openAuthModal('login');
      showToast('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để lưu phiên vào danh sách theo dõi.', 'info', 3000);
      return;
    }
    let res = store.toggleWatchlist(roomId);
    if (btn && res && typeof res.added === 'boolean') {
      btn.classList.toggle('active', res.added);
    }
    renderHomeShowcase();
  };
  window.handleCardHeart = window.toggleHeart;

  // =========================================================================
  // PRE-FOOTER EARLY NOTIFICATION FORM (Email + First Name + Last Name)
  // =========================================================================
  function initPreFooterEarlyAlertForm() {
    let form = document.getElementById('home-early-alert-form');
    let successBox = document.getElementById('home-early-alert-success');
    let successMeta = document.getElementById('early-alert-success-meta');
    let firstInput = document.getElementById('early-first-name');
    let lastInput = document.getElementById('early-last-name');
    let emailInput = document.getElementById('early-email');
    if (!form || !firstInput || !lastInput || !emailInput) return;

    function setFieldError(inputEl, errorId, message) {
      let errEl = document.getElementById(errorId);
      if (message) {
        inputEl.classList.add('is-invalid');
        inputEl.setAttribute('aria-invalid', 'true');
        if (errEl) errEl.textContent = message;
      } else {
        inputEl.classList.remove('is-invalid');
        inputEl.removeAttribute('aria-invalid');
        if (errEl) errEl.textContent = '';
      }
    }

    function validateFirstName() {
      let val = String(firstInput.value || '').trim();
      if (!val) {
        setFieldError(firstInput, 'error-early-first-name', 'Vui lòng nhập Tên.');
        return false;
      }
      setFieldError(firstInput, 'error-early-first-name', '');
      return true;
    }

    function validateLastName() {
      let val = String(lastInput.value || '').trim();
      if (!val) {
        setFieldError(lastInput, 'error-early-last-name', 'Vui lòng nhập Họ.');
        return false;
      }
      setFieldError(lastInput, 'error-early-last-name', '');
      return true;
    }

    function validateEmail() {
      let val = String(emailInput.value || '').trim();
      if (!val) {
        setFieldError(emailInput, 'error-early-email', 'Vui lòng nhập địa chỉ email.');
        return false;
      }
      if (!EMAIL_REGEX.test(val)) {
        setFieldError(emailInput, 'error-early-email', 'Địa chỉ email chưa đúng định dạng (vd: ten@domain.com).');
        return false;
      }
      setFieldError(emailInput, 'error-early-email', '');
      return true;
    }

    firstInput.addEventListener('input', function () {
      if (firstInput.classList.contains('is-invalid')) validateFirstName();
    });
    lastInput.addEventListener('input', function () {
      if (lastInput.classList.contains('is-invalid')) validateLastName();
    });
    emailInput.addEventListener('input', function () {
      if (emailInput.classList.contains('is-invalid')) validateEmail();
    });

    firstInput.addEventListener('blur', validateFirstName);
    lastInput.addEventListener('blur', validateLastName);
    emailInput.addEventListener('blur', validateEmail);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      let okFirst = validateFirstName();
      let okLast = validateLastName();
      let okEmail = validateEmail();

      if (!okFirst) { firstInput.focus(); return; }
      if (!okLast) { lastInput.focus(); return; }
      if (!okEmail) { emailInput.focus(); return; }

      let firstName = firstInput.value.trim();
      let lastName = lastInput.value.trim();
      let email = emailInput.value.trim().toLowerCase();
      let fullName = (lastName + ' ' + firstName).trim();

      try {
        let raw = window.localStorage.getItem(NEWSLETTER_STORAGE_KEY);
        let list = raw ? JSON.parse(raw) : [];
        let safeList = Array.isArray(list) ? list : [];
        let record = {
          firstName: firstName,
          lastName: lastName,
          fullName: fullName,
          email: email,
          consented: true,
          consentedAt: new Date().toISOString(),
          source: 'home-prefooter'
        };
        let idx = safeList.findIndex(function (item) {
          return item && String(item.email || '').toLowerCase() === email;
        });
        if (idx > -1) safeList[idx] = record;
        else safeList.unshift(record);
        window.localStorage.setItem(NEWSLETTER_STORAGE_KEY, JSON.stringify(safeList));
      } catch (err) {
        console.error('Early alert save error:', err);
      }

      form.hidden = true;
      if (successMeta) {
        successMeta.textContent = '';
        successMeta.appendChild(document.createTextNode('AuctionEngine sẽ gửi lịch mở sàn sớm cho '));
        let nameStrong = document.createElement('strong');
        nameStrong.textContent = fullName;
        successMeta.appendChild(nameStrong);
        successMeta.appendChild(document.createTextNode(' qua '));
        let emailStrong = document.createElement('strong');
        emailStrong.textContent = email;
        successMeta.appendChild(emailStrong);
        successMeta.appendChild(document.createTextNode('.'));
      }
      if (successBox) {
        successBox.hidden = false;
      }
    });
  }

  // Initial mount
  renderHomeShowcase();
  initPreFooterEarlyAlertForm();

  // Cross-device room sync
  window.addEventListener('aurelia:rooms-updated', function () {
    renderHomeShowcase();
  });

  // Selective store updates (avoid redundant re-renders on unrelated events)
  if (store && typeof store.subscribe === 'function') {
    store.subscribe(function (event) {
      if (!event || !event.type || RELEVANT_EVENTS.has(event.type)) {
        renderHomeShowcase();
      }
    });
  }
})();
