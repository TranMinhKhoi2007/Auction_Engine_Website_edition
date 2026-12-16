/**
 * AUCTION ENGINE - ROOM, WATCHLIST, CERTIFICATE & ADMIN MODAL HANDLERS
 * Handles PIN entry, room invites, auction results, watchlist, admin rejection, and certificates.
 */

import { catalogPhoto } from '../../core/catalog-photo.js';
import { showToast } from '../../core/utils.js';
import { findRoomByPin, submitPinWithValidation, clearPinErrorState, bindPinErrorReset } from '../../core/room-pin.js';

export function bindPinModalEvents() {
  const executePinBtn = document.getElementById('btn-modal-execute-pin');
  const pinInput = document.getElementById('modal-pin-input-field');

  bindPinErrorReset(pinInput);

  const executeJoin = () => {
    submitPinWithValidation({
      rawPin: pinInput ? pinInput.value : '',
      inputEl: pinInput,
      submitBtn: executePinBtn,
      loadingText: 'Đang kiểm tra...',
    });
  };

  if (executePinBtn) executePinBtn.addEventListener('click', executeJoin);
  if (pinInput) {
    pinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') executeJoin();
    });
  }
}

export function setupRoomModalHandlers() {
  window.openEnterPinModal = function() {
    window.openModal('modal-enter-pin');
    const listEl = document.getElementById('modal-pin-quick-rooms-list');
    if (listEl) {
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      const rooms = store ? store.getRooms() : [];
      if (rooms.length > 0) {
        listEl.innerHTML = rooms.slice(0, 4).map(r => `
          <button type="button" class="pin-modal__quick-btn" onclick="window.joinRoomByPin('${r.roomPin}')">
            <span class="pin-modal__quick-title"><strong>#${r.roomPin}</strong> &bull; ${r.title}</span>
            <span class="badge ${r.status === 'LIVE' ? 'badge--live' : 'badge--waiting'}">${r.status === 'LIVE' ? 'Đang Live' : 'Phòng Chờ'}</span>
          </button>
        `).join('');
      }
    }
    setTimeout(() => {
      const input = document.getElementById('modal-pin-input-field');
      if (input) {
        clearPinErrorState(input);
        input.value = '';
        input.focus();
      }
    }, 100);
  };

  window.joinRoomByPin = function(pin) {
    const pinInput = document.getElementById('modal-pin-input-field');
    const modal = document.getElementById('modal-enter-pin');
    const modalOpen = modal?.classList.contains('modal--active');
    const executePinBtn = modalOpen ? document.getElementById('btn-modal-execute-pin') : null;
    const activeInput = modalOpen ? pinInput : null;

    const room = findRoomByPin(pin);
    if (room && !modalOpen) {
      window.location.href = `live-room.html?room=${encodeURIComponent(room.roomPin || room.roomId)}`;
      return;
    }

    submitPinWithValidation({
      rawPin: pin,
      inputEl: activeInput,
      submitBtn: executePinBtn,
      loadingText: 'Đang kiểm tra...',
    });
  };

  window.openAuctionResultModal = function(data) {
    if (!data || !data.settledAt) return;
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    const finalPrice = Number(data.finalPrice || 0);
    const hasWinner = data.settleOutcome === 'SOLD' && !!data.winnerUid;

    const headlineEl = document.getElementById('result-headline');
    const sublineEl = document.getElementById('result-subline');
    const iconEl = document.getElementById('result-status-icon');

    if (headlineEl && sublineEl) {
      if (hasWinner) {
        headlineEl.textContent = 'Phiên đấu giá đã kết thúc thành công';
        sublineEl.textContent = 'Biên bản đã được xác lập và chứng thực bảo chứng theo quy chuẩn AUCTIONENGINE.';
        if (iconEl) iconEl.style.color = 'var(--accent-bid)';
      } else {
        headlineEl.textContent = 'Phiên đấu giá đã đóng (Không có giao dịch)';
        sublineEl.textContent = 'Không có lượt trả giá nào phát sinh trong thời gian diễn ra phiên.';
        if (iconEl) iconEl.style.color = 'var(--text-muted)';
      }
    }

    const roomPin = data.roomPin || (data.roomId ? String(data.roomId).replace(/[^0-9]/g, '') : '------');
    const pinEl = document.getElementById('result-room-pin');
    if (pinEl) pinEl.textContent = '#' + roomPin;

    const titleEl = document.getElementById('result-lot-title');
    if (titleEl) titleEl.textContent = data.title || 'Vật phẩm đấu giá';

    const settleEl = document.getElementById('result-settle-status');
    if (settleEl) settleEl.textContent = hasWinner ? 'Đấu giá thành công' : 'Đóng phiên không có người mua';

    const winnerEl = document.getElementById('result-winner-info');
    if (winnerEl) winnerEl.textContent = hasWinner ? (data.winnerName + ' (' + data.winnerPaddleId + ')') : 'Không có người trúng thầu';

    const priceEl = document.getElementById('result-final-price');
    if (priceEl) {
      const displayPrice = (hasWinner && finalPrice > 0) ? finalPrice : 0;
      priceEl.textContent = store ? store.formatCurrency(displayPrice) : (displayPrice.toLocaleString('vi-VN') + ' ₫');
    }

    const timeEl = document.getElementById('result-timestamp');
    if (timeEl) timeEl.textContent = new Date(data.settledAt).toLocaleString('vi-VN');

    window.openModal('modal-auction-result');
  };

  window.openWinningCertModal = window.openAuctionResultModal;

  window.openRoomInviteModal = function(roomId) {
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    const room = store ? store.getRoom(roomId) : null;
    if (!room) return;

    const pin = String(room.roomPin || room.roomId);
    const link = new URL('live-room.html', window.location.href);
    link.searchParams.set('room', pin);

    const pinDisplay = document.getElementById('invite-room-pin-display');
    const input = document.getElementById('invite-url-input');
    const status = document.getElementById('invite-copy-status');
    pinDisplay.textContent = pin;
    input.value = link.href;
    const qr = document.getElementById('invite-qr');
    qr.open = false;
    qr.ontoggle = function() {
      if (!qr.open) return;
      qr.querySelector('img').src = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' +
        encodeURIComponent(link.href);
    };
    status.textContent = '';

    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(link.hostname);
    document.getElementById('invite-network-note').textContent = isLoopback
      ? 'Liên kết này chỉ mở trên máy bạn. Để mời thiết bị khác, mở trang qua địa chỉ IP mạng nội bộ hoặc bản đã triển khai rồi sao chép lại.'
      : 'Người được mời đăng nhập bằng tài khoản riêng. Hãy giữ phòng mở khi thử đấu giá trên hai thiết bị.';

    document.getElementById('btn-copy-invite-url').onclick = async function() {
      try {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(input.value);
        } else {
          input.select();
          if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
        }
        status.textContent = 'Đã sao chép liên kết.';
      } catch (error) {
        input.select();
        status.textContent = 'Hãy sao chép liên kết đã được chọn.';
      }
    };

    window.openModal('modal-room-invite');
  };

  let watchlistPopoverOpen = false;
  let watchlistGlobalListenersBound = false;

  function escapeWlHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function positionWatchlistPopover() {
    const popover = document.getElementById('modal-watchlist');
    if (!popover || !watchlistPopoverOpen) return;
    const heartBtn = document.getElementById('wishlist-btn');
    const viewportW = window.innerWidth || document.documentElement.clientWidth || 1280;
    const margin = 12;
    const popWidth = Math.min(390, viewportW - margin * 2);

    if (heartBtn) {
      const rect = heartBtn.getBoundingClientRect();
      const idealLeft = rect.right - popWidth;
      const clampedLeft = Math.max(margin, Math.min(idealLeft, viewportW - popWidth - margin));
      const top = Math.max(8, rect.bottom + 8);
      popover.style.width = popWidth + 'px';
      popover.style.top = top + 'px';
      popover.style.left = clampedLeft + 'px';
      popover.style.right = 'auto';
    } else {
      popover.style.width = popWidth + 'px';
      popover.style.top = '72px';
      popover.style.left = Math.max(margin, viewportW - popWidth - margin) + 'px';
      popover.style.right = 'auto';
    }
  }

  function syncWatchlistHeaderBtn() {
    const heartBtn = document.getElementById('wishlist-btn');
    if (heartBtn) {
      heartBtn.setAttribute('aria-expanded', watchlistPopoverOpen ? 'true' : 'false');
      heartBtn.classList.toggle('is-popover-open', watchlistPopoverOpen);
    }
  }

  function renderWatchlistItems() {
    const store = window.AureliaApp || window.AuctionStore;
    const listEl = document.getElementById('modal-watchlist-items');
    const emptyEl = document.getElementById('modal-watchlist-empty');
    if (!store || !listEl) return;

    const rooms = store.getWatchedRooms ? store.getWatchedRooms() : [];
    if (rooms.length === 0) {
      listEl.innerHTML = '';
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    listEl.innerHTML = rooms.map(r => {
      const navPin = r.roomPin || r.roomId;
      const thumbSrc = catalogPhoto((r.images && r.images[0]) || store.getFallbackImage(r.title, r.categoryName));
      const priceVal = store.formatCurrency(r.currentPrice || r.startPrice || 0);
      const safeTitle = escapeWlHtml(r.title || 'Phiên đấu giá');
      const safePin = escapeWlHtml(navPin);
      const safeRoomId = String(r.roomId || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      return `
        <div class="wl-item">
          <a href="live-room.html?room=${encodeURIComponent(navPin)}" class="wl-item__link" onclick="window.closeWatchlistPopover()">
            <img src="${escapeWlHtml(thumbSrc)}" alt="" class="wl-item__thumb" loading="lazy" />
            <div class="wl-item__info">
              <div class="wl-item__title">${safeTitle}</div>
              <div class="wl-item__meta">
                <span class="wl-item__price font-mono">${escapeWlHtml(priceVal)}</span>
                <span class="wl-item__dot" aria-hidden="true">&bull;</span>
                <span class="wl-item__pin font-mono">#${safePin}</span>
              </div>
            </div>
          </a>
          <button
            type="button"
            class="wl-item__remove"
            title="Bỏ theo dõi"
            aria-label="Bỏ theo dõi ${safeTitle}"
            onclick="event.preventDefault(); event.stopPropagation(); window.removeWatchlistItem('${safeRoomId}')"
          >&times;</button>
        </div>
      `;
    }).join('');
  }

  function closeWatchlistPopover() {
    const popover = document.getElementById('modal-watchlist');
    watchlistPopoverOpen = false;
    if (popover) {
      popover.classList.remove('is-open');
      popover.setAttribute('aria-hidden', 'true');
    }
    syncWatchlistHeaderBtn();
  }

  if (!watchlistGlobalListenersBound && typeof document !== 'undefined') {
    watchlistGlobalListenersBound = true;

    document.addEventListener('click', (event) => {
      if (!watchlistPopoverOpen) return;
      const popover = document.getElementById('modal-watchlist');
      const heartBtn = document.getElementById('wishlist-btn');
      if (popover && popover.contains(event.target)) return;
      if (heartBtn && heartBtn.contains(event.target)) return;
      closeWatchlistPopover();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && watchlistPopoverOpen) {
        closeWatchlistPopover();
        const heartBtn = document.getElementById('wishlist-btn');
        if (heartBtn) heartBtn.focus({ preventScroll: true });
      }
    });

    window.addEventListener('resize', () => {
      if (watchlistPopoverOpen) positionWatchlistPopover();
    });

    window.addEventListener('scroll', () => {
      if (watchlistPopoverOpen) positionWatchlistPopover();
    }, { passive: true });
  }

  window.closeWatchlistPopover = closeWatchlistPopover;

  window.openWatchlistModal = function(forceOpen) {
    const popover = document.getElementById('modal-watchlist');
    if (!popover) return;
    if (watchlistPopoverOpen && forceOpen !== true) {
      closeWatchlistPopover();
      return;
    }
    if (typeof window.closeNotificationsPopover === 'function') window.closeNotificationsPopover();
    if (typeof window.closeWalletPopover === 'function') window.closeWalletPopover();
    watchlistPopoverOpen = true;
    renderWatchlistItems();
    popover.classList.add('is-open');
    popover.setAttribute('aria-hidden', 'false');
    syncWatchlistHeaderBtn();
    positionWatchlistPopover();
  };

  window.removeWatchlistItem = function(roomId) {
    const store = window.AureliaApp || window.AuctionStore;
    if (store) {
      store.toggleWatchlist(roomId);
      renderWatchlistItems();
      if (watchlistPopoverOpen) positionWatchlistPopover();
    }
  };

  window.openAdminRejectModal = function(roomId) {
    const store = window.AureliaApp || window.AuctionStore;
    const room = store ? store.getRoom(roomId) : null;
    if (!room) return;
    document.getElementById('admin-reject-room-id').value = room.roomId;
    document.getElementById('admin-reject-room-title').textContent = 'Từ chối phiên: ' + room.title + ' (PIN: #' + (room.roomPin || room.roomId) + ')';
    document.getElementById('admin-reject-reason-text').value = '';
    window.openModal('modal-admin-reject-reason');
  };

  window.confirmAdminReject = function() {
    const roomId = document.getElementById('admin-reject-room-id').value;
    const reason = document.getElementById('admin-reject-reason-text').value;
    if (!reason.trim()) {
      showToast('Thiếu lý do từ chối', 'Vui lòng nhập lý do từ chối cụ thể.', 'warning');
      document.getElementById('admin-reject-reason-text')?.focus();
      return;
    }
    const store = window.AureliaApp || window.AuctionStore;
    if (store && typeof store.rejectRoom === 'function') {
      store.rejectRoom(roomId, reason);
      window.closeModal('modal-admin-reject-reason');
      if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
    }
  };

  window.openCertificateModal = function(roomId) {
    const store = window.AureliaApp || window.AuctionStore;
    const room = roomId && store?.getRoom(roomId);
    if (!room?.settledAt || room.settleOutcome !== 'SOLD') return;
    const fields = {
      'cert-lot-title': room.title,
      'cert-lot-specs': room.categoryName || '',
      'cert-lot-pin': 'PIN #' + room.roomPin,
      'cert-winner-name': room.winnerName,
      'cert-winner-mssv': room.winnerPaddleId,
      'cert-hammer-price': store.formatCurrency(room.finalPrice),
      'cert-timestamp': new Date(room.settledAt).toLocaleString('vi-VN')
    };
    for (const [id, value] of Object.entries(fields)) {
      document.getElementById(id).textContent = value;
    }
    window.openModal('modal-print-certificate');
  };

  window.printCertificate = function() {
    window.print();
  };
}
