/**
 * AUCTION ENGINE - PAGE ENTRY: LIVE-ROOM (Auction Room Experience)
 * State-driven & role-aware live auction room preserving all backend business rules.
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/live-room.css';

import '../core/state.js';
import { showToast, showConfirmModal, copyTextWithFeedback, getLotStatus, generateFallbackSVG } from '../core/utils.js';
import { resolveCategoryDisplayName } from '../core/categories.js';
import { attachNumericNormalizeInput, normalizeLeadingZerosNumeric } from '../utils/auth-validation.js';
import { catalogPhoto } from '../core/catalog-photo.js';
import { findRoomByPin, submitPinWithValidation, bindPinErrorReset } from '../core/room-pin.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';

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

// Guest-accessible Auction Room (Browse Free, Action Gated)

// Safe immediate image fallback
window.handleImgError = function (img, title, cat) {
  if (!img) return;
  img.onerror = null;
  let safeTitle = String(title || img.alt || 'AUCTION LOT')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let safeCat = String(cat || 'PREMIUM LOT').toUpperCase();
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">' +
    '<rect width="100%" height="100%" fill="#141416"/>' +
    '<rect x="20" y="20" width="760" height="460" fill="none" stroke="#2B2B30" stroke-width="2"/>' +
    '<circle cx="400" cy="200" r="72" fill="none" stroke="#73737D" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.45"/>' +
    '<text x="400" y="330" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#73737D" letter-spacing="3" text-anchor="middle">' + safeCat + '</text>' +
    '<text x="400" y="366" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#F3F4F6" text-anchor="middle">' + (safeTitle.length > 44 ? safeTitle.substring(0, 41) + '...' : safeTitle) + '</text>' +
    '<text x="400" y="402" font-family="JetBrains Mono, monospace" font-size="12" fill="#73737D" text-anchor="middle">Chưa có hình ảnh khả dụng</text>' +
    '</svg>';
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};

(function () {
  let store = window.AUCTIONENGINEApp || window.AuctionStore;
  if (!store) {
    console.error('AuctionStore is missing!');
    return;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function checkIsHost(room, user) {
    if (!room || !user) return false;
    return Boolean(user.uid && room.sellerId && String(user.uid) === String(room.sellerId));
  }

  function formatDurationVietnamese(totalSeconds) {
    let sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
    if (sec === 0) return '15 phút';
    let h = Math.floor(sec / 3600);
    let m = Math.floor((sec % 3600) / 60);
    let s = sec % 60;
    let parts = [];
    if (h > 0) parts.push(h + ' giờ');
    if (m > 0) parts.push(m + ' phút');
    if (s > 0 && h === 0) parts.push(s + ' giây');
    return parts.join(' ') || '15 phút';
  }

  function formatCountdownHMS(totalSeconds) {
    let sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    let h = Math.floor(sec / 3600);
    let m = Math.floor((sec % 3600) / 60);
    let s = sec % 60;
    return (h < 10 ? '0' + h : String(h)) + ':' +
      (m < 10 ? '0' + m : String(m)) + ':' +
      (s < 10 ? '0' + s : String(s));
  }

  function formatDateTimePoint(isoOrTs) {
    if (!isoOrTs) return '—';
    let d = new Date(isoOrTs);
    if (Number.isNaN(d.getTime())) return '—';
    let hh = String(d.getHours()).padStart(2, '0');
    let mm = String(d.getMinutes()).padStart(2, '0');
    let dd = String(d.getDate()).padStart(2, '0');
    let mo = String(d.getMonth() + 1).padStart(2, '0');
    let yyyy = d.getFullYear();
    return hh + ':' + mm + ' · ' + dd + '/' + mo + '/' + yyyy;
  }

  function getMinimumValidNextBid(room) {
    let curr = Number(room.currentPrice || room.startPrice || 0);
    let step = Number(room.stepPrice || 1000000);
    // Backend placeBid rejects bidAmount <= currentPrice even on first bid, so next valid bid is always curr + step
    return curr + step;
  }

  let urlParams = new URLSearchParams(window.location.search);
  let roomParam = urlParams.get('room') || urlParams.get('id') || '839201';
  let currentRoom = store.getRoom(roomParam) || findRoomByPin(roomParam, store);
  let roomPin = String(currentRoom?.roomPin || roomParam).trim().replace(/^#/, '');
  let syncOverlay = document.getElementById('room-syncing-overlay');
  let syncTimer;
  let syncStatus = document.getElementById('room-peer-status');
  let clockInterval = null;
  let isPlacingBid = false;
  let isStartingAuction = false;

  function showPeerStatus(connected) {
    if (!syncStatus) return;
    if (connected) {
      syncStatus.textContent = 'Đồng bộ máy chủ ổn định';
      syncStatus.title = 'Giá và trạng thái phiên được đồng bộ tự động mỗi giây với máy chủ đấu giá';
    } else {
      syncStatus.textContent = 'Mất kết nối máy chủ · Đang đồng bộ lại';
      syncStatus.title = 'Dữ liệu có thể chưa cập nhật. Hệ thống đang tự động kết nối lại.';
    }
    syncStatus.classList.toggle('is-connected', Boolean(connected));
  }

  function hideRoomSyncOverlay() {
    clearTimeout(syncTimer);
    if (!syncOverlay) return;
    syncOverlay.classList.add('room-init-hidden');
    syncOverlay.style.display = 'none';
    syncOverlay.classList.remove('is-not-found');
  }

  function showRoomNotFoundState() {
    clearTimeout(syncTimer);
    if (clockInterval) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
    if (!syncOverlay) return;
    syncOverlay.classList.remove('room-init-hidden');
    syncOverlay.style.display = 'flex';
    syncOverlay.classList.add('is-not-found');
    let spinner = document.getElementById('sync-spinner');
    let nfIcon = document.getElementById('sync-notfound-icon');
    let titleEl = document.getElementById('sync-overlay-title');
    let descEl = document.getElementById('sync-overlay-desc');
    let actionsEl = document.getElementById('sync-overlay-actions');
    let badgeEl = document.getElementById('sync-notfound-pin-badge');
    if (spinner) spinner.style.display = 'none';
    if (nfIcon) nfIcon.style.display = 'inline-flex';
    if (titleEl) titleEl.textContent = 'Không tìm thấy phòng đấu giá';
    if (descEl) descEl.textContent = 'Mã phòng không chính xác hoặc phiên đấu giá này đã bị hủy.';
    if (badgeEl) {
      badgeEl.style.display = roomPin ? 'inline-block' : 'none';
      badgeEl.textContent = roomPin ? ('Mã phòng #' + roomPin) : '';
    }
    if (actionsEl) actionsEl.style.display = 'flex';
  }

  let nfForm = document.getElementById('notfound-pin-form');
  let nfInput = document.getElementById('notfound-pin-input');
  let nfBtn = document.getElementById('btn-notfound-pin-submit');
  bindPinErrorReset(nfInput);
  if (nfForm) {
    nfForm.addEventListener('submit', function (e) {
      e.preventDefault();
      submitPinWithValidation({
        rawPin: nfInput ? nfInput.value : '',
        inputEl: nfInput,
        submitBtn: nfBtn,
        loadingText: 'Đang kiểm tra...'
      });
    });
  }

  if (!currentRoom && syncOverlay) {
    let loadedRooms = store.getRooms ? store.getRooms() : [];
    if (loadedRooms.length > 0) {
      showRoomNotFoundState();
    } else {
      syncOverlay.classList.remove('room-init-hidden');
      syncOverlay.style.display = 'flex';
      syncTimer = setTimeout(showRoomNotFoundState, 3500);
    }
  }

  window.addEventListener('auction-connection', function (event) {
    showPeerStatus(event.detail);
  });
  showPeerStatus(true);
  window.roomId = currentRoom?.roomId;

  let soundSystem = null;
  try {
    if (typeof WebAudioSoundSystem === 'function') {
      soundSystem = new WebAudioSoundSystem();
    }
  } catch (e) {}

  // Tab Switcher (Bid History / Escrow Participants)
  window.switchRoomTab = function (tabName) {
    let btnBids = document.getElementById('tab-btn-bids');
    let btnDeps = document.getElementById('tab-btn-deposits');
    let cntBids = document.getElementById('tab-content-bids');
    let cntDeps = document.getElementById('tab-content-deposits');
    let isBids = tabName === 'bids';

    if (btnBids) {
      btnBids.classList.toggle('active', isBids);
      btnBids.setAttribute('aria-selected', isBids ? 'true' : 'false');
    }
    if (btnDeps) {
      btnDeps.classList.toggle('active', !isBids);
      btnDeps.setAttribute('aria-selected', !isBids ? 'true' : 'false');
    }
    if (cntBids) cntBids.classList.toggle('active', isBids);
    if (cntDeps) cntDeps.classList.toggle('active', !isBids);
  };

  // Admin Overflow Menu Controller
  let adminMenuBtn = document.getElementById('btn-room-admin-menu');
  let adminDropdown = document.getElementById('room-admin-dropdown');

  function setAdminMenuOpen(open) {
    if (!adminMenuBtn || !adminDropdown) return;
    adminMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    adminDropdown.hidden = !open;
  }

  if (adminMenuBtn) {
    adminMenuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      let currentlyOpen = adminMenuBtn.getAttribute('aria-expanded') === 'true';
      setAdminMenuOpen(!currentlyOpen);
    });
  }

  document.addEventListener('click', function (e) {
    if (!adminDropdown || adminDropdown.hidden) return;
    let wrap = document.getElementById('room-admin-menu-wrap');
    if (wrap && wrap.contains(e.target)) return;
    setAdminMenuOpen(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && adminDropdown && !adminDropdown.hidden) {
      setAdminMenuOpen(false);
      if (adminMenuBtn) adminMenuBtn.focus({ preventScroll: true });
    }
  });

  // Admin Actions inside Overflow Menu
  let btnAdminApprove = document.getElementById('admin-action-approve');
  if (btnAdminApprove) {
    btnAdminApprove.addEventListener('click', async function () {
      setAdminMenuOpen(false);
      if (!currentRoom) return;
      let ok = await showConfirmModal({
        title: 'Phê duyệt phiên đấu giá',
        message: 'Phê duyệt phiên "' + currentRoom.title + '" chuyển sang trạng thái Chờ khai mạc?',
        confirmText: 'Phê duyệt',
        cancelText: 'Hủy bỏ',
        variant: 'primary'
      });
      if (!ok) return;
      let res = store.approveRoom(currentRoom.roomId);
      if (res && res.success !== false) {
        showToast('Đã phê duyệt', 'Phiên đã chuyển sang trạng thái Chờ khai mạc.', 'success');
        renderRoom();
      }
    });
  }

  let btnAdminCancel = document.getElementById('admin-action-cancel');
  if (btnAdminCancel) {
    btnAdminCancel.addEventListener('click', async function () {
      setAdminMenuOpen(false);
      if (!currentRoom) return;
      let ok = await showConfirmModal({
        title: 'Hủy phiên đấu giá',
        message: 'Xác nhận hủy phiên "' + currentRoom.title + '"? Toàn bộ tiền ký quỹ (15%) của người tham gia sẽ được hoàn trả 100% về ví khả dụng.',
        confirmText: 'Xác nhận hủy phiên',
        cancelText: 'Quay lại',
        variant: 'danger'
      });
      if (!ok) return;
      let cancelled = store.cancelAuction(currentRoom.roomId, 'Quản trị viên hủy phiên đấu giá theo quy chế sàn.');
      if (cancelled) {
        showToast('Đã hủy phiên', 'Phiên đã được hủy và hoàn 100% tiền ký quỹ cho người tham gia.', 'info');
        renderRoom();
        if (typeof window.renderHeader === 'function') window.renderHeader();
      }
    });
  }

  window.adminDeleteThisRoom = async function () {
    setAdminMenuOpen(false);
    if (!currentRoom) return;
    let title = currentRoom.title || currentRoom.roomId;
    let ok = await showConfirmModal({
      title: 'Xóa vĩnh viễn phiên đấu giá',
      message: 'Bạn có chắc chắn muốn xóa vĩnh viễn phiên "' + title + '" (LOT #' + (currentRoom.roomPin || currentRoom.roomId) + ') khỏi hệ thống không? Hành động này không thể hoàn tác.',
      confirmText: 'Xóa vĩnh viễn',
      cancelText: 'Hủy bỏ',
      variant: 'danger'
    });
    if (!ok) return;
    if (store.deleteRoom(currentRoom.roomId || currentRoom.roomPin)) {
      showToast('Đã xóa phiên', 'Đã xóa thành công phiên đấu giá "' + title + '".', 'success');
      setTimeout(function () { window.location.href = 'auctions.html'; }, 350);
    }
  };

  let btnAdminDelete = document.getElementById('admin-action-delete');
  if (btnAdminDelete) {
    btnAdminDelete.addEventListener('click', function () {
      if (btnAdminDelete.disabled) return;
      window.adminDeleteThisRoom();
    });
  }

  // Media Gallery & Lightbox Controller
  let lightboxCurrentIndex = 0;
  let displayedGallery = [];
  let lightboxZoom = 1.0;
  let galleryTransitionSeq = 0;
  let galleryGhostCleanupTimer = null;
  let lightboxTransitionSeq = 0;

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function getRoomImages() {
    if (currentRoom && Array.isArray(currentRoom.images) && currentRoom.images.length > 0) {
      return currentRoom.images.filter(Boolean).map(catalogPhoto);
    }
    return [generateFallbackSVG(currentRoom?.title || 'Vật phẩm', currentRoom?.categoryName || 'Đấu giá')];
  }

  function transitionStageImage(mainImg, nextSrc, nextAlt, direction) {
    if (!mainImg) return;
    let ghostImg = document.getElementById('room-main-image-ghost');
    let prevSrc = mainImg.currentSrc || mainImg.getAttribute('src') || '';
    let seq = ++galleryTransitionSeq;
    clearTimeout(galleryGhostCleanupTimer);

    if (!ghostImg || !prevSrc || prefersReducedMotion()) {
      mainImg.style.transition = 'none';
      mainImg.style.opacity = '1';
      mainImg.style.transform = 'translate3d(0, 0, 0)';
      mainImg.src = nextSrc;
      mainImg.alt = nextAlt;
      if (ghostImg) {
        ghostImg.style.transition = 'none';
        ghostImg.style.opacity = '0';
        ghostImg.style.visibility = 'hidden';
      }
      return;
    }

    let dir = direction < 0 ? -1 : 1;

    // 1. Freeze outgoing image on ghost layer
    ghostImg.style.transition = 'none';
    ghostImg.src = prevSrc;
    ghostImg.style.visibility = 'visible';
    ghostImg.style.opacity = '1';
    ghostImg.style.transform = 'translate3d(0, 0, 0)';

    // 2. Stage incoming image slightly offset & transparent
    mainImg.style.transition = 'none';
    mainImg.style.opacity = '0';
    mainImg.style.transform = 'translate3d(' + (dir * 26) + 'px, 0, 0)';
    mainImg.src = nextSrc;
    mainImg.alt = nextAlt;

    let started = false;
    let startCrossfade = function () {
      if (started || seq !== galleryTransitionSeq) return;
      started = true;
      requestAnimationFrame(function () {
        if (seq !== galleryTransitionSeq) return;
        // Force style flush so browser interpolates smoothly from offset/0 -> center/1
        void mainImg.offsetWidth;
        ghostImg.style.transition = '';
        mainImg.style.transition = '';
        ghostImg.style.opacity = '0';
        ghostImg.style.transform = 'translate3d(' + (-dir * 20) + 'px, 0, 0)';
        mainImg.style.opacity = '1';
        mainImg.style.transform = 'translate3d(0, 0, 0)';

        galleryGhostCleanupTimer = setTimeout(function () {
          if (seq !== galleryTransitionSeq) return;
          ghostImg.style.visibility = 'hidden';
          ghostImg.style.transform = 'translate3d(0, 0, 0)';
        }, 500);
      });
    };

    if (mainImg.complete && mainImg.naturalWidth > 0) {
      startCrossfade();
    } else if (typeof mainImg.decode === 'function') {
      let fallbackTimer = setTimeout(startCrossfade, 140);
      mainImg.decode().then(function () {
        clearTimeout(fallbackTimer);
        startCrossfade();
      }).catch(function () {
        clearTimeout(fallbackTimer);
        startCrossfade();
      });
    } else {
      let loadTimer = setTimeout(startCrossfade, 140);
      mainImg.addEventListener('load', function () {
        clearTimeout(loadTimer);
        startCrossfade();
      }, { once: true });
    }
  }

  function syncGalleryIndex(nextIndex, directionHint) {
    let imgs = getRoomImages();
    if (!imgs.length) return;
    let prevIndex = lightboxCurrentIndex;
    let targetIndex = (nextIndex + imgs.length) % imgs.length;
    let mainImg = document.getElementById('room-main-image');
    let nextSrc = imgs[targetIndex];
    let nextAlt = (currentRoom?.title || 'Vật phẩm đấu giá') + ' - Ảnh ' + (targetIndex + 1);

    if (targetIndex === prevIndex && mainImg && (mainImg.getAttribute('src') === nextSrc || mainImg.src === nextSrc)) {
      return;
    }

    let direction = typeof directionHint === 'number' && directionHint !== 0
      ? directionHint
      : (targetIndex > prevIndex ? 1 : -1);

    lightboxCurrentIndex = targetIndex;

    if (mainImg) {
      transitionStageImage(mainImg, nextSrc, nextAlt, direction);
    }
    let counterPill = document.getElementById('gallery-counter-pill');
    if (counterPill) {
      counterPill.textContent = (lightboxCurrentIndex + 1) + ' / ' + imgs.length;
    }
    let thumbs = document.getElementById('room-gallery-thumbs');
    if (thumbs) {
      Array.from(thumbs.children).forEach(function (item, idx) {
        let active = idx === lightboxCurrentIndex;
        item.classList.toggle('active', active);
        if (active) {
          item.setAttribute('aria-current', 'true');
          try { item.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }); } catch {}
        } else {
          item.removeAttribute('aria-current');
        }
      });
    }
  }

  window.openLightbox = function (idx, initialZoom) {
    let imgs = getRoomImages();
    lightboxCurrentIndex = typeof idx === 'number' ? idx : lightboxCurrentIndex;
    lightboxZoom = typeof initialZoom === 'number' ? initialZoom : 1.0;

    let box = document.getElementById('media-lightbox');
    let imgEl = document.getElementById('lightbox-img');
    let titleEl = document.getElementById('lightbox-title');
    let counterEl = document.getElementById('lightbox-counter');
    let zoomEl = document.getElementById('lightbox-zoom-level');
    let lbPrev = document.getElementById('lightbox-prev-btn');
    let lbNext = document.getElementById('lightbox-next-btn');

    if (titleEl) titleEl.textContent = currentRoom?.title || 'Ảnh vật phẩm đấu giá';
    if (imgEl) {
      imgEl.style.opacity = '1';
      imgEl.src = imgs[lightboxCurrentIndex];
      imgEl.style.transform = 'scale(' + lightboxZoom + ')';
    }
    if (counterEl) counterEl.textContent = (lightboxCurrentIndex + 1) + ' / ' + imgs.length;
    if (zoomEl) zoomEl.textContent = Math.round(lightboxZoom * 100) + '%';
    if (lbPrev) lbPrev.hidden = imgs.length <= 1;
    if (lbNext) lbNext.hidden = imgs.length <= 1;

    if (box) {
      box.classList.add('active');
      box.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeLightbox = function () {
    let box = document.getElementById('media-lightbox');
    if (box) {
      box.classList.remove('active');
      box.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }
  };

  window.zoomLightbox = function (delta) {
    lightboxZoom = Math.min(3.0, Math.max(0.5, lightboxZoom + delta));
    let imgEl = document.getElementById('lightbox-img');
    let zoomEl = document.getElementById('lightbox-zoom-level');
    if (imgEl) imgEl.style.transform = 'scale(' + lightboxZoom + ')';
    if (zoomEl) zoomEl.textContent = Math.round(lightboxZoom * 100) + '%';
  };

  window.resetLightboxZoom = function () {
    lightboxZoom = 1.0;
    let imgEl = document.getElementById('lightbox-img');
    let zoomEl = document.getElementById('lightbox-zoom-level');
    if (imgEl) imgEl.style.transform = 'scale(1)';
    if (zoomEl) zoomEl.textContent = '100%';
  };

  window.navLightbox = function (step) {
    let imgs = getRoomImages();
    if (imgs.length <= 1) return;
    let dir = step < 0 ? -1 : 1;
    syncGalleryIndex(lightboxCurrentIndex + step, dir);
    lightboxZoom = 1.0;

    let imgEl = document.getElementById('lightbox-img');
    let counterEl = document.getElementById('lightbox-counter');
    let zoomEl = document.getElementById('lightbox-zoom-level');
    if (imgEl) {
      let seq = ++lightboxTransitionSeq;
      if (prefersReducedMotion()) {
        imgEl.src = imgs[lightboxCurrentIndex];
        imgEl.style.opacity = '1';
        imgEl.style.transform = 'scale(1)';
      } else {
        imgEl.style.transition = 'none';
        imgEl.style.opacity = '0';
        imgEl.style.transform = 'translate3d(' + (dir * 28) + 'px, 0, 0) scale(0.985)';
        imgEl.src = imgs[lightboxCurrentIndex];
        requestAnimationFrame(function () {
          if (seq !== lightboxTransitionSeq) return;
          void imgEl.offsetWidth;
          imgEl.style.transition = '';
          imgEl.style.opacity = '1';
          imgEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        });
      }
    }
    if (counterEl) counterEl.textContent = (lightboxCurrentIndex + 1) + ' / ' + imgs.length;
    if (zoomEl) zoomEl.textContent = '100%';
  };

  // Gallery stage event bindings (click, keyboard, arrows, touch swipe)
  let mediaStageEl = document.getElementById('media-stage');
  let mainWrap = document.getElementById('main-image-wrap');
  let galleryPrevBtn = document.getElementById('gallery-prev-btn');
  let galleryNextBtn = document.getElementById('gallery-next-btn');

  if (mainWrap) {
    mainWrap.addEventListener('click', function () {
      window.openLightbox(lightboxCurrentIndex, 1.0);
    });
    mainWrap.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        window.openLightbox(lightboxCurrentIndex, 1.0);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        syncGalleryIndex(lightboxCurrentIndex - 1, -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        syncGalleryIndex(lightboxCurrentIndex + 1, 1);
      }
    });
    let touchStartX = null;
    mainWrap.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    mainWrap.addEventListener('touchend', function (e) {
      if (touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
      let dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 40 && getRoomImages().length > 1) {
        let swipeDir = dx < 0 ? 1 : -1;
        syncGalleryIndex(lightboxCurrentIndex + swipeDir, swipeDir);
      }
    }, { passive: true });
  }

  if (galleryPrevBtn) {
    galleryPrevBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      syncGalleryIndex(lightboxCurrentIndex - 1, -1);
    });
  }
  if (galleryNextBtn) {
    galleryNextBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      syncGalleryIndex(lightboxCurrentIndex + 1, 1);
    });
  }

  document.addEventListener('keydown', function (e) {
    let box = document.getElementById('media-lightbox');
    if (!box || !box.classList.contains('active')) return;
    if (e.key === 'Escape') window.closeLightbox();
    else if (e.key === 'ArrowLeft') window.navLightbox(-1);
    else if (e.key === 'ArrowRight') window.navLightbox(1);
    else if (e.key === '+' || e.key === '=') window.zoomLightbox(0.25);
    else if (e.key === '-' || e.key === '_') window.zoomLightbox(-0.25);
  });

  // Main Render Function
  let lastKnownLeaderUid = (currentRoom && currentRoom.leaderUid) || '';

  function renderRoom() {
    let room = store.getRoom(window.roomId || roomParam) || findRoomByPin(roomParam, store);
    if (!room) {
      let roomsNow = store.getRooms ? store.getRooms() : [];
      if (currentRoom || roomsNow.length > 0) {
        showRoomNotFoundState();
      }
      return;
    }

    window.roomId = room.roomId;
    hideRoomSyncOverlay();
    currentRoom = room;
    lastKnownLeaderUid = room.leaderUid || '';

    let currentUser = store.getCurrentUser();
    let isAdmin = Boolean(currentUser && (currentUser.isAdmin === true || currentUser.role === 'admin'));
    let isHost = checkIsHost(room, currentUser);

    let bids = store.getBids(room.roomId) || [];
    let deposits = store.getDeposits().filter(function (d) {
      return d.roomId === room.roomId ||
        d.roomId === room.roomPin ||
        d.roomId === ('room-' + room.roomPin) ||
        String(d.roomId).replace('room-', '') === String(room.roomPin);
    });

    let effStatus = (typeof getLotStatus === 'function')
      ? getLotStatus(room)
      : (room.status || 'WAITING');
    let isCancelled = effStatus === 'ENDED' && room.settleOutcome === 'CANCELLED';

    // 1. Breadcrumb & Role-Separated Admin Overflow Menu
    let lotDisplay = 'LOT #' + (room.roomPin || room.lotNumber || '------');
    let crumbEl = document.getElementById('room-pin-crumb');
    if (crumbEl) crumbEl.textContent = lotDisplay;

    let adminMenuWrap = document.getElementById('room-admin-menu-wrap');
    if (adminMenuWrap) {
      adminMenuWrap.hidden = !isAdmin;
      if (isAdmin) {
        if (btnAdminApprove) btnAdminApprove.hidden = effStatus !== 'PENDING_APPROVAL';
        if (btnAdminCancel) btnAdminCancel.hidden = !(effStatus === 'WAITING' || effStatus === 'LIVE');
        if (btnAdminDelete) {
          let hasDeposits = deposits.length > 0;
          btnAdminDelete.disabled = hasDeposits;
          let delLabel = document.getElementById('admin-action-delete-label');
          if (delLabel) {
            delLabel.textContent = hasDeposits
              ? 'Không thể xóa (đã có ký quỹ)'
              : 'Xóa vĩnh viễn phiên';
          }
        }
      }
    }

    // 2. Asset Heading (Category · LOT · Title · Short Desc — no duplicate status badge!)
    let catName = resolveCategoryDisplayName(room.category, room.categoryName, store.getCategories ? store.getCategories() : []);
    let catBadge = document.getElementById('room-cat-badge');
    if (catBadge) catBadge.textContent = catName;

    let lotCodeEl = document.getElementById('room-lot-code');
    if (lotCodeEl) lotCodeEl.textContent = lotDisplay;

    let titleEl = document.getElementById('room-lot-title');
    if (titleEl) titleEl.textContent = room.title || 'Vật phẩm đấu giá';

    let descEl = document.getElementById('room-lot-desc');
    if (descEl) {
      descEl.textContent = String(room.shortDesc || room.fullDesc || '').trim();
    }

    // 3. Single Canonical Status Pill inside Auction Control Panel
    let statusBadgeEl = document.getElementById('podium-status-badge');
    let statusTextEl = document.getElementById('podium-status-text');
    let pillMod = 'room-status-pill--waiting';
    let pillText = 'Chờ khai mạc';

    if (effStatus === 'PENDING_APPROVAL') {
      pillMod = 'room-status-pill--pending';
      pillText = 'Chờ phê duyệt';
    } else if (effStatus === 'REJECTED') {
      pillMod = 'room-status-pill--danger';
      pillText = 'Bị từ chối';
    } else if (effStatus === 'LIVE') {
      pillMod = 'room-status-pill--live';
      pillText = 'Đang LIVE';
    } else if (isCancelled) {
      pillMod = 'room-status-pill--danger';
      pillText = 'Đã hủy';
    } else if (effStatus === 'ENDED') {
      pillMod = 'room-status-pill--ended';
      pillText = 'Đã kết thúc';
    }

    if (statusBadgeEl) statusBadgeEl.className = 'room-status-pill ' + pillMod;
    if (statusTextEl) statusTextEl.textContent = pillText;

    let pinEl = document.getElementById('podium-room-pin-display');
    if (pinEl) pinEl.textContent = lotDisplay;

    let copyPinBtn = document.getElementById('btn-copy-room-pin');
    if (copyPinBtn) {
      copyPinBtn.onclick = function () {
        copyTextWithFeedback(String(room.roomPin || room.roomId), 'Đã sao chép mã phòng', 'Mã phòng ' + lotDisplay + ' đã được sao chép.');
      };
    }

    let inviteBtn = document.getElementById('btn-invite-modal');
    if (inviteBtn) {
      inviteBtn.hidden = effStatus === 'REJECTED' || effStatus === 'ENDED' || isCancelled;
    }

    // 4. Media Gallery (Vertical thumbnails & arrows ONLY when > 1 image) + Top-Right Watchlist Button
    let galleryImages = getRoomImages();
    let mainImg = document.getElementById('room-main-image');
    let thumbs = document.getElementById('room-gallery-thumbs');
    let counterPill = document.getElementById('gallery-counter-pill');
    let hasMulti = galleryImages.length > 1;

    if (mediaStageEl) {
      mediaStageEl.classList.toggle('media-stage--single', !hasMulti);
      mediaStageEl.classList.toggle('media-stage--multi', hasMulti);
    }
    if (counterPill) {
      counterPill.hidden = !hasMulti;
      counterPill.textContent = (lightboxCurrentIndex + 1) + ' / ' + galleryImages.length;
    }
    if (galleryPrevBtn) galleryPrevBtn.hidden = !hasMulti;
    if (galleryNextBtn) galleryNextBtn.hidden = !hasMulti;

    // Sync top-right Watchlist button on image stage (hidden for own created rooms & unapproved/rejected rooms)
    let stageWatchBtn = document.getElementById('btn-room-watchlist');
    let stageWatchLabel = document.getElementById('btn-room-watchlist-label');
    if (stageWatchBtn) {
      let canShowWatch = Boolean(!isHost && effStatus !== 'PENDING_APPROVAL' && effStatus !== 'REJECTED');
      stageWatchBtn.hidden = !canShowWatch;
      if (canShowWatch) {
        let checkWatchFn = store.isWatched || store.isInWatchlist;
        let watched = Boolean(
          checkWatchFn &&
          (checkWatchFn.call(store, room.roomId) || (room.roomPin && checkWatchFn.call(store, room.roomPin)))
        );
        stageWatchBtn.classList.toggle('is-watched', watched);
        stageWatchBtn.setAttribute('aria-pressed', watched ? 'true' : 'false');
        stageWatchBtn.setAttribute('aria-label', watched ? 'Bỏ theo dõi phiên đấu giá' : 'Theo dõi phiên đấu giá');
        if (stageWatchLabel) stageWatchLabel.textContent = watched ? 'Đã theo dõi' : 'Theo dõi';
      }
    }

    if (mainImg && thumbs && (
      galleryImages.length !== displayedGallery.length ||
      galleryImages.some(function (url, i) { return url !== displayedGallery[i]; })
    )) {
      displayedGallery = galleryImages.slice();
      lightboxCurrentIndex = 0;
      mainImg.src = galleryImages[0];
      mainImg.alt = (room.title || 'Vật phẩm đấu giá') + ' - Ảnh 1';
      thumbs.replaceChildren();
      thumbs.hidden = !hasMulti;
      if (hasMulti) {
        galleryImages.forEach(function (url, index) {
          let button = document.createElement('button');
          button.type = 'button';
          button.className = 'media-thumb-item' + (index === 0 ? ' active' : '');
          button.setAttribute('aria-label', 'Xem ảnh ' + (index + 1) + ' trên ' + galleryImages.length);
          if (index === 0) button.setAttribute('aria-current', 'true');
          let image = new Image();
          image.src = url;
          image.alt = '';
          button.append(image);
          button.onclick = function () {
            syncGalleryIndex(index);
          };
          thumbs.append(button);
        });
      }
    }

    // 5. Specifications Table
    let specsTbody = document.querySelector('#room-specs-table tbody');
    if (specsTbody) {
      let specs = room.specs || {};
      let specKeys = Object.keys(specs).filter(function (key) {
        return String(specs[key] ?? '').trim().length > 0;
      });
      specsTbody.innerHTML = '';
      if (specKeys.length > 0) {
        specKeys.forEach(function (key) {
          let tr = document.createElement('tr');
          let th = document.createElement('th');
          th.textContent = key;
          let td = document.createElement('td');
          td.textContent = String(specs[key]);
          tr.append(th, td);
          specsTbody.append(tr);
        });
      } else {
        specsTbody.innerHTML = '<tr><td colspan="2" class="text-muted">Chưa có thông số chi tiết.</td></tr>';
      }
    }

    // 6. Provenance & Appraisal (Conditional — completely hidden when all 4 fields are empty)
    let appraisalCardEl = document.getElementById('room-appraisal-card');
    let appraisal = (room.appraisal && typeof room.appraisal === 'object') ? room.appraisal : {};
    let appraisalEntries = [
      { itemId: 'appraisal-item-inspector', valId: 'appraisal-inspector', val: String(appraisal.inspector || '').trim() },
      { itemId: 'appraisal-item-score', valId: 'appraisal-score', val: String(appraisal.score || '').trim() },
      { itemId: 'appraisal-item-certno', valId: 'appraisal-certno', val: String(appraisal.certNo || '').trim() },
      { itemId: 'appraisal-item-provenance', valId: 'appraisal-provenance', val: String(appraisal.provenance || '').trim() }
    ];
    let hasAnyAppraisal = appraisalEntries.some(function (entry) { return entry.val.length > 0; });
    if (appraisalCardEl) {
      appraisalCardEl.hidden = !hasAnyAppraisal;
    }
    let specsSourceTag = document.getElementById('room-specs-source-tag');
    if (specsSourceTag) {
      specsSourceTag.textContent = hasAnyAppraisal
        ? 'Thông tin kèm hồ sơ thẩm định'
        : 'Thông tin do người đăng cung cấp';
    }
    if (hasAnyAppraisal) {
      appraisalEntries.forEach(function (entry) {
        let itemEl = document.getElementById(entry.itemId);
        let valEl = document.getElementById(entry.valId);
        let present = entry.val.length > 0;
        if (itemEl) {
          itemEl.hidden = !present;
          itemEl.style.display = present ? '' : 'none';
        }
        if (valEl) valEl.textContent = present ? entry.val : '';
      });
    }

    // Technical Reference Metadata inside collapsible Rules section
    let sellerMetaEl = document.getElementById('room-seller-meta');
    if (sellerMetaEl) {
      sellerMetaEl.textContent = (room.sellerName || 'Chủ tài sản') + (room.sellerPaddleId ? ' (' + room.sellerPaddleId + ')' : '');
    }
    let internalIdEl = document.getElementById('room-internal-id');
    if (internalIdEl) internalIdEl.textContent = room.roomId || room.id || '—';
    let copyInternalBtn = document.getElementById('btn-copy-internal-id');
    if (copyInternalBtn) {
      copyInternalBtn.onclick = function () {
        copyTextWithFeedback(String(room.roomId || room.id || ''), 'Đã sao chép', 'Đã sao chép mã tham chiếu nội bộ.');
      };
    }

    // 7. Price Block (One Source of Truth — zero starting price duplication!)
    let priceLabelEl = document.getElementById('label-price-box');
    let priceValEl = document.getElementById('podium-current-price');
    let leaderBoxEl = document.getElementById('podium-leader-box');
    let bidCountTagEl = document.getElementById('podium-bid-count-tag');
    let nextBidRowEl = document.getElementById('podium-next-bid-row');
    let nextBidValEl = document.getElementById('podium-next-bid-val');
    let startPriceRefRow = document.getElementById('podium-start-price-row');
    let startPriceRefEl = document.getElementById('podium-start-price');

    let displayPrice = Number(room.currentPrice || room.startPrice || 0);
    let startPriceNum = Number(room.startPrice || 0);
    let minNextBid = getMinimumValidNextBid(room);

    if (effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL' || effStatus === 'REJECTED') {
      if (priceLabelEl) priceLabelEl.textContent = 'Giá khởi điểm';
      if (priceValEl) priceValEl.textContent = store.formatCurrency(startPriceNum);
      if (leaderBoxEl) {
        leaderBoxEl.textContent = effStatus === 'REJECTED'
          ? 'Phiên không được mở sàn'
          : 'Chưa có lượt trả giá';
      }
      if (bidCountTagEl) bidCountTagEl.hidden = true;
      if (nextBidRowEl) nextBidRowEl.hidden = true;
      if (startPriceRefRow) startPriceRefRow.hidden = true;
    } else if (effStatus === 'LIVE') {
      if (priceLabelEl) priceLabelEl.textContent = 'Giá hiện tại';
      if (priceValEl) priceValEl.textContent = store.formatCurrency(displayPrice);
      if (bidCountTagEl) {
        bidCountTagEl.hidden = false;
        bidCountTagEl.textContent = bids.length + ' lượt trả giá';
      }
      if (leaderBoxEl) {
        if (room.leaderName) {
          leaderBoxEl.innerHTML = 'Đang dẫn đầu: <strong>' + escapeHtml(room.leaderName) + '</strong> (' + escapeHtml(room.leaderPaddleId || '---') + ')';
        } else {
          leaderBoxEl.textContent = 'Chưa có lượt trả giá nào';
        }
      }
      if (nextBidRowEl) nextBidRowEl.hidden = false;
      if (nextBidValEl) nextBidValEl.textContent = store.formatCurrency(minNextBid);
      if (startPriceRefRow) startPriceRefRow.hidden = false;
      if (startPriceRefEl) startPriceRefEl.textContent = store.formatCurrency(startPriceNum);
    } else if (isCancelled) {
      if (priceLabelEl) priceLabelEl.textContent = 'Giá khởi điểm';
      if (priceValEl) priceValEl.textContent = store.formatCurrency(startPriceNum);
      if (bidCountTagEl) bidCountTagEl.hidden = true;
      if (leaderBoxEl) leaderBoxEl.textContent = 'Phiên đã bị hủy · Tiền ký quỹ đã được hoàn 100%';
      if (nextBidRowEl) nextBidRowEl.hidden = true;
      if (startPriceRefRow) startPriceRefRow.hidden = true;
    } else {
      // ENDED (SOLD / NO_BIDS / PAYMENT_DEFAULT)
      let hasWinner = Boolean((room.winnerUid || room.leaderUid) && (room.winnerName || room.leaderName) && room.settleOutcome !== 'NO_BIDS' && room.settleOutcome !== 'PAYMENT_DEFAULT');
      if (priceLabelEl) priceLabelEl.textContent = hasWinner ? 'Giá chốt cuối cùng' : 'Giá khởi điểm';
      if (priceValEl) priceValEl.textContent = store.formatCurrency(hasWinner ? (room.finalPrice || displayPrice) : startPriceNum);
      if (bidCountTagEl) {
        bidCountTagEl.hidden = false;
        bidCountTagEl.textContent = bids.length + ' lượt trả giá';
      }
      if (leaderBoxEl) {
        if (hasWinner) {
          let wName = room.winnerName || room.leaderName;
          let wPaddle = room.winnerPaddleId || room.leaderPaddleId || '---';
          leaderBoxEl.innerHTML = 'Người thắng: <strong>' + escapeHtml(wName) + '</strong> (' + escapeHtml(wPaddle) + ')';
        } else if (room.settleOutcome === 'PAYMENT_DEFAULT') {
          leaderBoxEl.textContent = 'Người thắng chưa hoàn tất thanh toán';
        } else {
          leaderBoxEl.textContent = 'Kết thúc không có lượt trả giá';
        }
      }
      if (nextBidRowEl) nextBidRowEl.hidden = true;
      if (startPriceRefRow) startPriceRefRow.hidden = !hasWinner;
      if (startPriceRefEl) startPriceRefEl.textContent = store.formatCurrency(startPriceNum);
    }

    // 8. Auction Parameters (Step Price & Deposit)
    let stepPrEl = document.getElementById('podium-step-price');
    if (stepPrEl) stepPrEl.textContent = '+' + store.formatCurrency(room.stepPrice);
    let depPrEl = document.getElementById('podium-deposit-price');
    if (depPrEl) depPrEl.textContent = store.formatCurrency(room.depositAmount);

    // 9. Role + State Action Deck & Mobile Sticky Live Bar
    renderActionDeck(room, currentUser, isHost, effStatus, isCancelled, bids, deposits);

    // 10. Render History Tabs
    renderBidsTab(bids, effStatus);
    renderDepositsTab(deposits);

    // Sync time block immediately
    updateTimeBlock(room, effStatus, isCancelled, bids.length);
  }
  window.renderRoom = renderRoom;

  function renderActionDeck(room, currentUser, isHost, effStatus, isCancelled, bids, deposits) {
    let panelWaiting = document.getElementById('deck-panel-waiting');
    let panelLive = document.getElementById('deck-panel-live');
    let panelEnded = document.getElementById('deck-panel-ended');
    let mobileBar = document.getElementById('mobile-live-bid-bar');
    let mainEl = document.getElementById('live-room-main');

    panelWaiting.style.display = 'none';
    panelLive.style.display = 'none';
    panelEnded.style.display = 'none';

    let hasDeposited = Boolean(currentUser && deposits.some(function (d) {
      return d.uid === currentUser.uid && d.status === 'LOCKED';
    }));
    let isLeader = Boolean(currentUser && room.leaderUid && String(currentUser.uid) === String(room.leaderUid));

    // Mobile Sticky Live Bidding Bar: ONLY in LIVE state for non-Host eligible/non-leading Bidder
    let showMobileBar = Boolean(effStatus === 'LIVE' && !isHost && currentUser && !isLeader);
    if (mobileBar) {
      mobileBar.hidden = !showMobileBar;
      if (showMobileBar) {
        let mLabel = document.getElementById('mobile-live-bar-label');
        let mVal = document.getElementById('mobile-live-bar-val');
        let mBtn = document.getElementById('btn-mobile-live-cta');
        if (hasDeposited) {
          let nextMin = getMinimumValidNextBid(room);
          if (mLabel) mLabel.textContent = 'Mức giá tiếp theo';
          if (mVal) mVal.textContent = store.formatCurrency(nextMin);
          if (mBtn) {
            mBtn.textContent = 'Đặt giá ngay';
            mBtn.onclick = function () {
              let inputEl = document.getElementById('custom-bid-input');
              if (inputEl) {
                inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(function () { inputEl.focus(); }, 250);
              }
            };
          }
        } else {
          if (mLabel) mLabel.textContent = 'Tiền ký quỹ (15%)';
          if (mVal) mVal.textContent = store.formatCurrency(room.depositAmount);
          if (mBtn) {
            mBtn.textContent = 'Ký quỹ ngay';
            mBtn.onclick = function () {
              if (window.openDepositModal) window.openDepositModal(window.roomId);
            };
          }
        }
      }
    }
    if (mainEl) {
      mainEl.classList.toggle('has-mobile-bid-bar', showMobileBar);
    }

    if (effStatus === 'PENDING_APPROVAL' || effStatus === 'REJECTED') {
      panelWaiting.style.display = 'flex';
      let hostWaitEl = document.getElementById('waiting-host-actions');
      let guestWaitEl = document.getElementById('waiting-guest-auth');
      let bidderWaitEl = document.getElementById('waiting-bidder-actions');
      let descEl = document.getElementById('deck-waiting-desc');
      let startBtn = document.getElementById('btn-start-auction-now');
      let isRejected = effStatus === 'REJECTED';

      if (guestWaitEl) guestWaitEl.style.display = 'none';

      if (isHost) {
        hostWaitEl.style.display = 'flex';
        bidderWaitEl.style.display = 'none';
        if (descEl) {
          descEl.textContent = isRejected
            ? ('Phiên đã bị từ chối thẩm định. Lý do: ' + (room.rejectionReason || 'Hồ sơ chưa đạt yêu cầu.'))
            : 'Phiên đang chờ Quản trị viên thẩm định. Nút khai mạc sẽ mở khóa ngay khi được phê duyệt.';
        }
        if (startBtn) {
          startBtn.disabled = true;
        }
      } else {
        hostWaitEl.style.display = 'none';
        bidderWaitEl.style.display = 'none';
        if (descEl) {
          descEl.textContent = isRejected
            ? 'Phiên đấu giá này đã bị từ chối thẩm định và không nhận đặt cọc.'
            : 'Phiên đang chờ Quản trị viên thẩm định và phê duyệt. Chức năng ký quỹ sẽ mở khi phiên chuyển sang Chờ khai mạc.';
        }
      }
      return;
    }

    if (effStatus === 'WAITING') {
      panelWaiting.style.display = 'flex';
      let hostWait = document.getElementById('waiting-host-actions');
      let guestWait = document.getElementById('waiting-guest-auth');
      let bidderWait = document.getElementById('waiting-bidder-actions');
      let waitDesc = document.getElementById('deck-waiting-desc');
      let startBtnReady = document.getElementById('btn-start-auction-now');

      if (startBtnReady) {
        startBtnReady.disabled = isStartingAuction;
      }

      if (isHost) {
        hostWait.style.display = 'flex';
        if (guestWait) guestWait.style.display = 'none';
        bidderWait.style.display = 'none';
        if (waitDesc) {
          waitDesc.textContent = 'Phiên đấu giá chưa bắt đầu. Kiểm tra lại thông tin phiên trước khi khai mạc.';
        }
      } else if (!currentUser) {
        hostWait.style.display = 'none';
        bidderWait.style.display = 'none';
        if (guestWait) guestWait.style.display = 'flex';
        if (waitDesc) {
          waitDesc.textContent = 'Phiên đấu giá sẽ bắt đầu khi chủ phòng khai mạc. Đăng nhập hoặc đăng ký tài khoản để nộp ký quỹ 15% trước giờ mở sàn.';
        }
      } else {
        hostWait.style.display = 'none';
        if (guestWait) guestWait.style.display = 'none';
        bidderWait.style.display = 'flex';
        if (waitDesc) {
          waitDesc.textContent = hasDeposited
            ? 'Phiên đấu giá sẽ bắt đầu khi chủ phòng khai mạc.'
            : 'Phiên đấu giá sẽ bắt đầu khi chủ phòng khai mạc. Bạn có thể nộp ký quỹ 15% trước để sẵn sàng trả giá.';
        }
        let notDepWrap = document.getElementById('waiting-bidder-not-deposited');
        let hasDepWrap = document.getElementById('waiting-bidder-has-deposited');
        if (notDepWrap) notDepWrap.style.display = hasDeposited ? 'none' : 'block';
        if (hasDepWrap) hasDepWrap.style.display = hasDeposited ? 'flex' : 'none';
        let pEl = document.getElementById('waiting-user-paddle');
        if (pEl && currentUser) pEl.textContent = currentUser.paddleId || '#PD----';
      }
      return;
    }

    if (effStatus === 'LIVE') {
      panelLive.style.display = 'flex';
      let liveHostControls = document.getElementById('live-host-controls');
      let liveGuestAuth = document.getElementById('live-guest-auth');
      let liveNeedDeposit = document.getElementById('live-need-deposit');
      let liveReadyBidding = document.getElementById('live-ready-bidding');

      liveHostControls.style.display = 'none';
      liveGuestAuth.style.display = 'none';
      liveNeedDeposit.style.display = 'none';
      liveReadyBidding.style.display = 'none';

      if (isHost) {
        liveHostControls.style.display = 'flex';
        let settleBtn = document.getElementById('btn-host-settle-early');
        let settleNote = document.getElementById('host-settle-note');
        let hasBids = bids.length > 0;
        if (settleBtn) settleBtn.disabled = !hasBids;
        if (settleNote) {
          settleNote.textContent = hasBids
            ? ('Hiện có ' + bids.length + ' lượt trả giá hợp lệ. Bạn có thể gõ búa chốt phiên sớm ở mức ' + store.formatCurrency(room.currentPrice) + '.')
            : 'Chủ tài sản không tham gia trả giá. Cần có ít nhất 1 lượt trả giá hợp lệ để chốt phiên sớm.';
        }
      } else if (!currentUser) {
        liveGuestAuth.style.display = 'flex';
      } else if (!hasDeposited) {
        liveNeedDeposit.style.display = 'flex';
        let depValEl = document.getElementById('deck-deposit-needed-display');
        if (depValEl) depValEl.textContent = store.formatCurrency(room.depositAmount);
      } else {
        liveReadyBidding.style.display = 'flex';
        let paddleEl = document.getElementById('bidding-user-paddle');
        if (paddleEl) paddleEl.textContent = currentUser.paddleId || '#PD----';

        let currP = Number(room.currentPrice || room.startPrice);
        let stepP = Number(room.stepPrice || 1000000);
        let s1 = currP + stepP;
        let s2 = currP + stepP * 2;
        let s5 = currP + stepP * 5;

        let b1v = document.getElementById('btn-step-1x-val');
        let b2v = document.getElementById('btn-step-2x-val');
        let b5v = document.getElementById('btn-step-5x-val');
        if (b1v) b1v.textContent = store.formatCurrency(s1);
        if (b2v) b2v.textContent = store.formatCurrency(s2);
        if (b5v) b5v.textContent = store.formatCurrency(s5);

        let customInp = document.getElementById('custom-bid-input');
        if (customInp && (!customInp.value || (document.activeElement !== customInp && Number(normalizeLeadingZerosNumeric(customInp.value)) < s1))) {
          customInp.value = String(s1);
        }
        if (customInp) updateCustomBidPreview(customInp.value);

        let leaderWarningEl = document.getElementById('bidding-leader-warning');
        let bidEntryEl = document.getElementById('bid-entry');
        if (bidEntryEl) bidEntryEl.hidden = Boolean(isLeader);
        if (leaderWarningEl) {
          leaderWarningEl.style.display = isLeader ? 'block' : 'none';
          leaderWarningEl.textContent = isLeader
            ? 'Bạn đang dẫn đầu phiên này. Bạn có thể đặt giá tiếp khi có người vượt giá.'
            : '';
        }
      }
      return;
    }

    // ENDED or CANCELLED
    panelEnded.style.display = 'flex';
    let endedDesc = document.getElementById('deck-ended-desc');
    if (endedDesc) {
      if (isCancelled) {
        endedDesc.textContent = 'Phiên đấu giá đã bị hủy. ' + (room.cancelReason || 'Toàn bộ tiền ký quỹ 15% đã được hoàn trả 100% về ví khả dụng.');
      } else if ((room.winnerUid || room.leaderUid) && room.settleOutcome !== 'NO_BIDS' && room.settleOutcome !== 'PAYMENT_DEFAULT') {
        let winnerLabel = escapeHtml(room.winnerName || room.leaderName || 'Nhà sưu tầm');
        let winnerPad = escapeHtml(room.winnerPaddleId || room.leaderPaddleId || '---');
        endedDesc.innerHTML = 'Phiên đấu giá đã kết thúc. Quyền sở hữu thuộc về <strong>' + winnerLabel + '</strong> (' + winnerPad + ') với giá chốt <strong>' + escapeHtml(store.formatCurrency(room.finalPrice || room.currentPrice)) + '</strong>.';
      } else if (room.settleOutcome === 'PAYMENT_DEFAULT') {
        endedDesc.textContent = 'Phiên đã kết thúc nhưng người trúng thầu không đủ số dư khả dụng để tất toán phần còn lại.';
      } else {
        endedDesc.textContent = 'Phiên đấu giá đã kết thúc mà không có lượt trả giá nào. Toàn bộ tiền ký quỹ 15% đã được hoàn trả 100% về ví khả dụng.';
      }
    }
  }

  function renderBidsTab(bids, effStatus) {
    let countEl = document.getElementById('tab-bids-count');
    if (countEl) countEl.textContent = String(bids ? bids.length : 0);

    let tbody = document.getElementById('bids-table-body');
    if (!tbody) return;

    if (!bids || bids.length === 0) {
      let emptyMsg = (effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL')
        ? 'Chưa có lượt trả giá nào. Lịch sử sẽ xuất hiện khi phiên bắt đầu.'
        : 'Chưa có lượt trả giá nào trong phiên này.';
      tbody.innerHTML = '<tr><td colspan="3" class="bids-empty-cell">' + escapeHtml(emptyMsg) + '</td></tr>';
      return;
    }

    tbody.innerHTML = bids.map(function (b, idx) {
      let timeStr = b.timestamp
        ? new Date(b.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : 'Vừa xong';
      let isLead = idx === 0;
      return '<tr class="' + (isLead ? 'is-leader-row' : '') + '">' +
        '<td class="font-mono text-muted">' + escapeHtml(timeStr) + '</td>' +
        '<td><strong>' + escapeHtml(b.bidderName || 'Nhà sưu tầm') + '</strong> <span class="font-mono text-muted">(' + escapeHtml(b.paddleId || '---') + ')</span></td>' +
        '<td class="bids-col-right font-mono"><strong>' + escapeHtml(store.formatCurrency(b.amount)) + '</strong></td>' +
        '</tr>';
    }).join('');
  }

  function renderDepositsTab(deposits) {
    let countEl = document.getElementById('tab-deposits-count');
    if (countEl) countEl.textContent = String(deposits ? deposits.length : 0);

    let tbody = document.getElementById('deposits-table-body');
    if (!tbody) return;

    if (!deposits || deposits.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="bids-empty-cell">Chưa có người tham gia ký quỹ cho phiên này.</td></tr>';
      return;
    }

    tbody.innerHTML = deposits.map(function (d) {
      let statusText = 'Đang ký quỹ';
      if (d.status === 'REFUNDED') statusText = 'Đã hoàn 100%';
      else if (d.status === 'APPLIED_TO_WIN') statusText = 'Đã áp dụng trúng thầu';
      else if (d.status === 'FORFEITED') statusText = 'Đã khấu trừ cọc';
      return '<tr>' +
        '<td class="font-mono"><strong>' + escapeHtml(d.paddleId || '---') + '</strong></td>' +
        '<td>' + escapeHtml(d.fullName || d.userName || 'Nhà sưu tầm') + '</td>' +
        '<td class="bids-col-right font-mono">' + escapeHtml(store.formatCurrency(d.amount)) + '</td>' +
        '<td class="bids-col-right text-muted">' + escapeHtml(statusText) + '</td>' +
        '</tr>';
    }).join('');
  }

  // Time Block Controller (Clearly separates Duration, Start/End Timestamp, and Countdown)
  function updateTimeBlock(room, tickStatus, isCancelled, bidCount) {
    let clockEl = document.getElementById('podium-countdown-clock');
    let titleEl = document.getElementById('podium-timer-title');
    let subEl = document.getElementById('podium-timer-sub');
    let bannerEl = document.getElementById('anti-sniping-banner');

    if (tickStatus === 'WAITING' || tickStatus === 'PENDING_APPROVAL') {
      let totalSecs = room.durationSeconds || Math.round((Number(room.durationMinutes) || 15) * 60);
      if (titleEl) titleEl.textContent = 'Thời lượng phiên';
      if (clockEl) {
        clockEl.textContent = formatDurationVietnamese(totalSecs);
        clockEl.className = 'podium-time-value';
      }
      if (subEl) {
        subEl.textContent = tickStatus === 'PENDING_APPROVAL'
          ? 'Đang chờ Quản trị viên thẩm định trước khi mở sàn'
          : 'Đếm ngược bắt đầu khi chủ phòng khai mạc';
      }
      if (bannerEl) bannerEl.style.display = 'none';
      return;
    }

    if (tickStatus === 'REJECTED') {
      if (titleEl) titleEl.textContent = 'Trạng thái mở sàn';
      if (clockEl) {
        clockEl.textContent = 'Không mở sàn';
        clockEl.className = 'podium-time-value podium-time-value--danger';
      }
      if (subEl) subEl.textContent = 'Phiên đã bị từ chối thẩm định';
      if (bannerEl) bannerEl.style.display = 'none';
      return;
    }

    if (tickStatus === 'ENDED') {
      if (titleEl) titleEl.textContent = isCancelled ? 'Thời điểm hủy phiên' : 'Thời điểm kết thúc';
      if (clockEl) {
        clockEl.textContent = formatDateTimePoint(room.settledAt || room.endTime);
        clockEl.className = 'podium-time-value';
      }
      if (subEl) {
        subEl.textContent = isCancelled
          ? 'Toàn bộ tiền ký quỹ 15% đã được hoàn trả'
          : ('Tổng cộng ' + bidCount + ' lượt trả giá hợp lệ');
      }
      if (bannerEl) bannerEl.style.display = 'none';
      return;
    }

    // LIVE Countdown
    let endMs = room.endTime ? new Date(room.endTime).getTime() : 0;
    let diffMs = Math.max(0, endMs - Date.now());
    let totalSec = Math.floor(diffMs / 1000);

    if (titleEl) titleEl.textContent = 'Thời gian còn lại';
    if (clockEl) {
      clockEl.textContent = formatCountdownHMS(totalSec);
      if (totalSec <= 30) {
        clockEl.className = 'podium-time-value podium-time-value--danger';
      } else if (totalSec <= 120) {
        clockEl.className = 'podium-time-value podium-time-value--warning';
      } else {
        clockEl.className = 'podium-time-value';
      }
    }
    if (subEl) {
      subEl.textContent = room.startTime
        ? ('Mở phiên lúc ' + formatDateTimePoint(room.startTime) + ' · Gia hạn +30s khi trả giá cuối phiên')
        : 'Gia hạn +30 giây khi có lượt trả giá trong 30 giây cuối';
    }
    if (bannerEl) {
      bannerEl.style.display = (totalSec <= 30 && totalSec > 0) ? 'flex' : 'none';
    }
    if (totalSec <= 5 && totalSec > 0 && soundSystem) {
      soundSystem.playCountdownBeep(totalSec === 1 ? 1200 : 800);
    }
  }

  function startCountdown() {
    if (clockInterval) clearInterval(clockInterval);
    function tick() {
      let room = store.getRoom(window.roomId);
      if (!room) return;
      let tickStatus = (typeof getLotStatus === 'function')
        ? getLotStatus(room)
        : (room.status || 'WAITING');
      let isCancelled = tickStatus === 'ENDED' && room.settleOutcome === 'CANCELLED';
      let bids = store.getBids(room.roomId) || [];
      updateTimeBlock(room, tickStatus, isCancelled, bids.length);
    }
    tick();
    clockInterval = setInterval(tick, 1000);
  }

  // Host Action: Start Auction (with Confirmation & Loading state)
  let btnStart = document.getElementById('btn-start-auction-now');
  if (btnStart) {
    btnStart.addEventListener('click', async function () {
      if (isStartingAuction || !currentRoom) return;
      if (currentRoom.status === 'PENDING_APPROVAL') {
        showToast('Phiên đang chờ duyệt', 'Phiên đấu giá cần Quản trị viên phê duyệt trước khi mở sàn.', 'warning');
        return;
      }
      let durSecs = currentRoom.durationSeconds || Math.round((Number(currentRoom.durationMinutes) || 15) * 60);
      let ok = await showConfirmModal({
        title: 'Khai mạc phiên đấu giá',
        message: 'Xác nhận mở sàn phiên "' + currentRoom.title + '" với giá khởi điểm ' +
          store.formatCurrency(currentRoom.startPrice) + ' và thời lượng ' +
          formatDurationVietnamese(durSecs) + '? Đồng hồ đếm ngược sẽ chạy ngay sau khi xác nhận.',
        confirmText: 'Bắt đầu phiên',
        cancelText: 'Kiểm tra lại',
        variant: 'primary'
      });
      if (!ok) return;

      isStartingAuction = true;
      let labelSpan = btnStart.querySelector('span');
      let prevLabel = labelSpan ? labelSpan.textContent : 'Bắt đầu phiên đấu giá';
      btnStart.disabled = true;
      if (labelSpan) labelSpan.textContent = 'Đang mở sàn...';

      try {
        let updated = store.startAuction(window.roomId);
        if (updated) {
          currentRoom = updated;
          if (soundSystem) soundSystem.playGavelStrike(1, 250);
          showToast('Đã mở sàn đấu giá', 'Phiên đấu giá đã bắt đầu đếm ngược thời gian!', 'success');
          renderRoom();
        } else {
          showToast('Chưa thể mở sàn', 'Phiên chưa đủ điều kiện mở sàn hoặc đang chờ Quản trị viên phê duyệt.', 'warning');
        }
      } finally {
        isStartingAuction = false;
        if (labelSpan) labelSpan.textContent = prevLabel;
        renderRoom();
      }
    });
  }

  // Gallery Top-Right Action: Watchlist toggle (stopPropagation so it never opens Lightbox)
  let btnWatchlist = document.getElementById('btn-room-watchlist');
  if (btnWatchlist) {
    btnWatchlist.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!currentRoom || typeof store.toggleWatchlist !== 'function') return;
      let curr = store.getCurrentUser ? store.getCurrentUser() : null;
      if (!curr) {
        if (typeof window.openAuthModal === 'function') window.openAuthModal('login');
        showToast('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để lưu phiên vào danh sách theo dõi.', 'info', 3000);
        return;
      }
      if (checkIsHost(currentRoom, curr)) return;
      store.toggleWatchlist(currentRoom.roomId);
      renderRoom();
    });
  }

  // Host Action: Settle Early
  let btnSettle = document.getElementById('btn-host-settle-early');
  if (btnSettle) {
    btnSettle.addEventListener('click', async function () {
      let bids = store.getBids(window.roomId);
      if (!bids || bids.length === 0) {
        showToast('Chưa thể chốt phiên', 'Cần có ít nhất 1 lượt trả giá hợp lệ để chốt phiên sớm.', 'warning');
        return;
      }
      let ok = await showConfirmModal({
        title: 'Gõ búa chốt phiên ngay',
        message: 'Xác nhận gõ búa chốt phiên "' + currentRoom.title + '" ở mức giá ' +
          store.formatCurrency(currentRoom.currentPrice) + '?',
        confirmText: 'Gõ búa chốt phiên',
        cancelText: 'Hủy bỏ',
        variant: 'warning'
      });
      if (!ok) return;
      btnSettle.disabled = true;
      let settled = store.settleAuction(window.roomId);
      if (settled) {
        if (soundSystem) soundSystem.playGavelStrike(3, 300);
        renderRoom();
        if (typeof window.renderHeader === 'function') window.renderHeader();
        if (window.openAuctionResultModal) {
          window.openAuctionResultModal(settled);
        }
      } else {
        btnSettle.disabled = false;
      }
    });
  }

  // View Auction Result Modal
  let btnViewResult = document.getElementById('btn-view-auction-result');
  if (btnViewResult) {
    btnViewResult.addEventListener('click', function () {
      if (window.openAuctionResultModal && currentRoom) {
        window.openAuctionResultModal(currentRoom);
      }
    });
  }

  // Normalized Custom Bid Input & Dynamic CTA Preview
  function updateCustomBidPreview(rawVal) {
    let previewEl = document.getElementById('custom-bid-preview');
    let submitLabelEl = document.getElementById('btn-submit-bid-label');
    let normalized = normalizeLeadingZerosNumeric(rawVal);
    let num = Number(normalized);
    if (previewEl) {
      previewEl.textContent = num > 0 && store ? ('Số tiền sẽ đặt: ' + store.formatCurrency(num)) : '';
    }
    if (submitLabelEl && !isPlacingBid) {
      submitLabelEl.textContent = num > 0 && store
        ? ('Đặt giá ' + store.formatCurrency(num))
        : 'Xác nhận đặt giá';
    }
  }

  let customBidInputEl = document.getElementById('custom-bid-input');
  if (customBidInputEl) {
    attachNumericNormalizeInput(customBidInputEl, function (normalized) {
      updateCustomBidPreview(normalized);
    });
  }

  function setBidAmount(amount) {
    let inp = document.getElementById('custom-bid-input');
    let normalized = normalizeLeadingZerosNumeric(String(amount ?? ''));
    if (inp) inp.value = normalized;
    updateCustomBidPreview(normalized);
  }

  let b1 = document.getElementById('btn-step-1x');
  let b2 = document.getElementById('btn-step-2x');
  let b5 = document.getElementById('btn-step-5x');
  if (b1) {
    b1.addEventListener('click', function () {
      if (!currentRoom) return;
      setBidAmount(Number(currentRoom.currentPrice || currentRoom.startPrice) + Number(currentRoom.stepPrice || 1000000));
    });
  }
  if (b2) {
    b2.addEventListener('click', function () {
      if (!currentRoom) return;
      setBidAmount(Number(currentRoom.currentPrice || currentRoom.startPrice) + Number(currentRoom.stepPrice || 1000000) * 2);
    });
  }
  if (b5) {
    b5.addEventListener('click', function () {
      if (!currentRoom) return;
      setBidAmount(Number(currentRoom.currentPrice || currentRoom.startPrice) + Number(currentRoom.stepPrice || 1000000) * 5);
    });
  }

  // Submit Bid (Double-click guard + clear feedback)
  let btnBid = document.getElementById('btn-submit-bid');
  if (btnBid) {
    btnBid.addEventListener('click', function () {
      if (isPlacingBid || !currentRoom) return;
      let inp = document.getElementById('custom-bid-input');
      let normalizedBid = normalizeLeadingZerosNumeric(inp ? inp.value : '');
      if (inp && inp.value !== normalizedBid) {
        inp.value = normalizedBid;
        updateCustomBidPreview(normalizedBid);
      }
      let amount = Number(normalizedBid || 0);
      if (!amount || amount <= 0) {
        showToast('Mức giá không hợp lệ', 'Vui lòng nhập mức giá hợp lệ lớn hơn giá hiện tại.', 'warning');
        return;
      }

      isPlacingBid = true;
      btnBid.disabled = true;
      let submitLabelEl = document.getElementById('btn-submit-bid-label');
      if (submitLabelEl) submitLabelEl.textContent = 'Đang gửi lượt trả giá...';

      try {
        let res = store.placeBid(window.roomId, amount, 'MANUAL');
        if (res && res.success) {
          showToast('Đặt giá thành công', 'Đã ghi nhận mức giá ' + store.formatCurrency(amount) + '.', 'success', 3000);
          if (soundSystem) soundSystem.playGavelStrike(1, 200);
          renderRoom();
        } else {
          let rawMsg = (res && res.message) || '';
          let isInsufficient = Boolean(
            res && (res.isOverLimit || /số dư|tối đa bạn có thể trả|khả năng thanh toán tối đa/i.test(rawMsg))
          );
          let toastMsg = rawMsg || 'Mức giá không hợp lệ hoặc bạn chưa ký quỹ.';
          if (isInsufficient) {
            if (res && typeof res.maxAffordable === 'number') {
              toastMsg = 'Mức tối đa bạn có thể trả hiện tại là ' + store.formatCurrency(res.maxAffordable) + '.';
            } else {
              let amtMatch = rawMsg.match(/(\d[\d.]*\s*₫)/);
              if (amtMatch) toastMsg = 'Mức tối đa bạn có thể trả hiện tại là ' + amtMatch[1] + '.';
            }
          }
          showToast(
            isInsufficient ? 'Số dư không đủ' : 'Không thể đặt giá',
            toastMsg,
            'error',
            4500,
            isInsufficient ? 'ae-bid-insufficient' : undefined,
            isInsufficient ? {
              label: 'Nạp ví ngay →',
              onClick: function () {
                if (typeof window.openWalletModal === 'function') window.openWalletModal();
                else window.location.assign('dashboard.html?tab=wallet');
              }
            } : undefined
          );
        }
      } finally {
        setTimeout(function () {
          isPlacingBid = false;
          btnBid.disabled = false;
          updateCustomBidPreview(inp ? inp.value : '');
        }, 250);
      }
    });
  }

  // Invite Participants Modal
  let btnPodiumInvite = document.getElementById('btn-invite-modal');
  if (btnPodiumInvite) {
    btnPodiumInvite.addEventListener('click', function () {
      if (window.openRoomInviteModal) window.openRoomInviteModal(window.roomId);
    });
  }

  window.quickLoginInRoom = function (userKey) {
    store.quickLogin(userKey);
    renderRoom();
  };

  // Realtime Sync & Toast Alerts (Outbid + Escrow Deposit)
  function notifyOutbidToast(rivalName, rivalPaddle, bidAmount) {
    if (!window.showToast) return;
    let name = rivalName || 'Đối thủ';
    let paddle = rivalPaddle ? (' (' + rivalPaddle + ')') : '';
    let bidPriceStr = store.formatCurrency(Number(bidAmount || (currentRoom && currentRoom.currentPrice) || 0));
    window.showToast(
      'Bị vượt giá',
      name + paddle + ' vừa trả ' + bidPriceStr + '.',
      'warning',
      4500,
      'ae-outbid-alert',
      {
        label: 'Trả giá ngay →',
        onClick: function () {
          let inputEl = document.getElementById('custom-bid-input');
          if (inputEl) {
            inputEl.focus();
            inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      }
    );
  }

  function notifyDepositToast(lockedAmount, room) {
    if (!window.showToast) return;
    let targetRoom = room || currentRoom;
    let amount = Number(lockedAmount || (targetRoom && targetRoom.depositAmount) || Math.round(((targetRoom && targetRoom.startPrice) || 0) * 0.15));
    let pinLabel = (targetRoom && (targetRoom.roomPin || targetRoom.roomId)) ? (' #' + (targetRoom.roomPin || targetRoom.roomId)) : '';
    window.showToast(
      'Ký quỹ thành công',
      'Đã tạm khóa ' + store.formatCurrency(amount) + ' (15%) cho phiên' + pinLabel + '.',
      'success',
      4000,
      'ae-escrow-deposit'
    );
  }

  store.subscribe(function (event) {
    if (!event) return;
    if (event.type === 'SERVER_SYNC') {
      let prevLeaderUid = (currentRoom && currentRoom.leaderUid) || lastKnownLeaderUid || '';
      let prevPrice = currentRoom ? Number(currentRoom.currentPrice || 0) : 0;
      let wasClosed = Boolean(currentRoom && currentRoom.settledAt);
      let prevUser = store.getCurrentUser ? store.getCurrentUser() : null;
      let wasDeposited = Boolean(
        prevUser && currentRoom && store.hasUserDeposited && store.hasUserDeposited(currentRoom.roomId, prevUser.uid)
      );

      renderRoom();

      if (!wasClosed && currentRoom && currentRoom.settledAt) {
        window.openAuctionResultModal?.(currentRoom);
      }

      let currUser = store.getCurrentUser ? store.getCurrentUser() : prevUser;
      if (currUser && currentRoom) {
        let isNowDeposited = Boolean(store.hasUserDeposited && store.hasUserDeposited(currentRoom.roomId, currUser.uid));
        if (!wasDeposited && isNowDeposited && Date.now() - (window.__aeLastDepositToastAt || 0) > 2500) {
          notifyDepositToast(currentRoom.depositAmount, currentRoom);
        }

        let nextLeaderUid = currentRoom.leaderUid || '';
        let nextPrice = Number(currentRoom.currentPrice || 0);
        if (
          prevLeaderUid &&
          String(prevLeaderUid) === String(currUser.uid) &&
          nextLeaderUid &&
          String(nextLeaderUid) !== String(currUser.uid) &&
          nextPrice >= prevPrice &&
          !currentRoom.settledAt
        ) {
          notifyOutbidToast(currentRoom.leaderName, currentRoom.leaderPaddleId, nextPrice);
        }
      }
      return;
    }

    if (event.type === 'WATCHLIST_UPDATED' || event.type === 'USER_SWITCHED') {
      renderRoom();
      return;
    }

    if (
      event.type === 'NEW_BID' ||
      event.type === 'ESCROW_DEPOSITED' ||
      event.type === 'ROOM_UPDATED' ||
      event.type === 'AUCTION_STARTED' ||
      event.type === 'AUCTION_SETTLED' ||
      event.type === 'TIME_FAST_FORWARD'
    ) {
      if (event.payload && (event.payload.roomId === window.roomId || (event.payload.room && event.payload.room.roomId === window.roomId))) {
        let currUserLocal = store.getCurrentUser ? store.getCurrentUser() : null;
        let newBid = event.payload.bid;
        let prevLeader = event.payload.prevLeaderUid != null ? event.payload.prevLeaderUid : lastKnownLeaderUid;
        let newLeader = (newBid && (newBid.bidderUid || newBid.uid)) || (event.payload.room && event.payload.room.leaderUid) || '';
        let isUserOutbid = Boolean(
          event.type === 'NEW_BID' &&
          currUserLocal &&
          prevLeader &&
          String(prevLeader) === String(currUserLocal.uid) &&
          newLeader &&
          String(newLeader) !== String(currUserLocal.uid)
        );
        let depositedByCurrentUser = Boolean(
          event.type === 'ESCROW_DEPOSITED' &&
          currUserLocal &&
          event.payload.deposit &&
          String(event.payload.deposit.uid) === String(currUserLocal.uid)
        );

        renderRoom();

        if (isUserOutbid && newBid) {
          notifyOutbidToast(newBid.bidderName, newBid.paddleId, newBid.amount || (currentRoom && currentRoom.currentPrice) || 0);
        }
        if (depositedByCurrentUser && Date.now() - (window.__aeLastDepositToastAt || 0) > 2500) {
          notifyDepositToast(event.payload.deposit.amount, currentRoom);
        }
      }
    }
  });

  // Initial Mount
  renderRoom();
  startCountdown();

  if (urlParams.get('openInvite') === 'true') {
    setTimeout(function () {
      if (window.openRoomInviteModal) window.openRoomInviteModal(window.roomId);
    }, 300);
  }
})();
