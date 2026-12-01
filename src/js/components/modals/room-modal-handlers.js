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

  window.openWatchlistModal = function() {
    const store = window.AureliaApp || window.AuctionStore;
    const listEl = document.getElementById('modal-watchlist-items');
    const emptyEl = document.getElementById('modal-watchlist-empty');
    if (store && listEl) {
      const rooms = store.getWatchedRooms();
      if (rooms.length === 0) {
        listEl.innerHTML = '';
        if (emptyEl) emptyEl.style.display = 'block';
      } else {
        if (emptyEl) emptyEl.style.display = 'none';
        listEl.innerHTML = rooms.map(r => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--bg-page);border:1px solid var(--border-color);border-radius:8px;padding:10px 14px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${catalogPhoto((r.images && r.images[0]) || store.getFallbackImage(r.title, r.categoryName))}" alt="" style="width:48px;height:48px;border-radius:6px;object-fit:cover;border:1px solid var(--border-color);" />
              <div>
                <div style="font-weight:700;font-size:0.82rem;color:var(--text-primary);">${r.title}</div>
                <div style="font-size:0.72rem;color:var(--text-muted);">
                  <strong style="color:#059669;font-family:var(--font-mono);">${store.formatCurrency(r.currentPrice || r.startPrice)}</strong> &bull; PIN: #${r.roomPin || r.roomId}
                </div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
              <a href="live-room.html?room=${r.roomPin || r.roomId}" class="btn btn--primary btn--sm" style="font-size:0.72rem;padding:4px 8px;">Vào Phòng</a>
              <button type="button" class="btn btn--outline btn--sm" style="font-size:0.72rem;padding:4px 6px;color:#DC2626;" onclick="window.removeWatchlistItem('${r.roomId}')">&times;</button>
            </div>
          </div>
        `).join('');
      }
    }
    window.openModal('modal-watchlist');
  };

  window.removeWatchlistItem = function(roomId) {
    const store = window.AureliaApp || window.AuctionStore;
    if (store) {
      store.toggleWatchlist(roomId);
      window.openWatchlistModal();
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
