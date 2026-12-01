import { catalogPhoto } from '../core/catalog-photo.js';
import { getLotStatus, generateFallbackSVG } from '../core/utils.js';

function escapeAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeJsSingleQuoted(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' ');
}

export function isAdminUser(user) {
  return Boolean(
    user &&
      (user.isAdmin === true ||
        user.role === 'admin' ||
        user.email === 'thang.pn@auctionengine.vn' ||
        user.paddleId === '#PD-6651')
  );
}

let lotCardDelegationBound = false;

function ensureLotCardDelegation() {
  if (lotCardDelegationBound || typeof document === 'undefined') return;
  lotCardDelegationBound = true;
  document.addEventListener('click', (event) => {
    const heartBtn = event.target.closest?.('.lot-card-heart-btn[data-room-id]');
    if (heartBtn) {
      event.preventDefault();
      event.stopPropagation();
      window.toggleHeart?.(heartBtn.dataset.roomId, heartBtn);
      return;
    }
    const adminDelBtn = event.target.closest?.('.lot-card-admin-del-btn[data-room-id]');
    if (adminDelBtn) {
      event.preventDefault();
      event.stopPropagation();
      window.adminQuickDeleteRoom?.(adminDelBtn.dataset.roomId, adminDelBtn.dataset.roomTitle);
    }
  });
}

export function renderLotCard(room, { store, watchlist = [], isAdmin = false } = {}) {
  ensureLotCardDelegation();
  const idOrPin = room.roomId || room.roomPin;
  const navPin = room.roomPin || room.roomId;
  const safeIdAttr = escapeAttr(idOrPin);
  const safeNavPin = encodeURIComponent(String(navPin || ''));
  const jsId = escapeJsSingleQuoted(idOrPin);
  const jsTitle = escapeJsSingleQuoted(room.title || '');
  const jsCat = escapeJsSingleQuoted(room.categoryName || '');
  const safeTitle = escapeAttr(room.title || '');
  const safeCatText = escapeAttr(room.categoryName || 'TÀI SẢN CAO CẤP');

  const effStatus =
    typeof getLotStatus === 'function'
      ? getLotStatus(room)
      : room.status === 'PENDING_APPROVAL'
        ? 'WAITING'
        : room.status;

  let statusBadge = 'badge--waiting';
  let statusText = 'CHỜ MỞ SÀN';
  if (effStatus === 'LIVE') {
    statusBadge = 'badge--live';
    statusText = 'ĐANG DIỄN RA';
  } else if (effStatus === 'ENDED') {
    statusBadge = 'badge--ended';
    statusText = 'ĐÃ KẾT THÚC';
  }

  let timeStr = 'Đã kết thúc';
  if (effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL') {
    timeStr = 'Chờ khai mạc';
  } else if (effStatus === 'LIVE') {
    const remainingMs = room.endTime
      ? Math.max(0, new Date(room.endTime).getTime() - Date.now())
      : 0;
    const totalSecs = Math.floor(remainingMs / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    timeStr =
      remainingMs > 0
        ? mins + ':' + (secs < 10 ? '0' : '') + secs
        : 'Đang chốt phiên';
  }

  const rawImg =
    (room.images && room.images[0]) ||
    (store && typeof store.getFallbackImage === 'function'
      ? store.getFallbackImage(room.title, room.categoryName)
      : generateFallbackSVG(room.title, room.categoryName));
  const imgUrl = catalogPhoto(rawImg);

  const currentPrice = room.currentPrice || room.startPrice || 0;
  const formattedPrice =
    store && typeof store.formatCurrency === 'function'
      ? store.formatCurrency(currentPrice)
      : String(currentPrice);

  const isHearted =
    watchlist.indexOf(room.roomId) > -1 || watchlist.indexOf(room.roomPin) > -1;

  const adminDelBtn = isAdmin
    ? `<button type="button" class="lot-card-admin-del-btn" data-room-id="${safeIdAttr}" data-room-title="${safeTitle}" title="Xóa phiên này (Quyền Admin)" aria-label="Xóa phiên ${safeTitle}">
        <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        <span class="lot-card-admin-del-text">Xóa (Admin)</span>
      </button>`
    : '';

  const isWaiting = effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL';

  return `
    <article class="lot-card" data-room-pin="${escapeAttr(room.roomPin || idOrPin)}">
      <button type="button" class="lot-card-heart-btn ${isHearted ? 'active' : ''}" data-room-id="${safeIdAttr}" title="Lưu vào danh sách theo dõi" aria-label="Lưu vào danh sách theo dõi">
        <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
      </button>

      <div class="lot-card__media">
        <img src="${escapeAttr(imgUrl)}" alt="${safeTitle}" class="lot-card__img" loading="lazy" onerror="if (window.handleImgError) window.handleImgError(this, '${jsTitle}', '${jsCat}');">
        <div class="lot-card__top-overlay">
          <span class="badge ${statusBadge}">${statusText}</span>
        </div>
        ${adminDelBtn}
      </div>

      <div class="lot-card__body">
        <div class="lot-card__meta-row">
          <div class="lot-card__category">${safeCatText}</div>
          <span class="badge lot-card-pin-badge">#PIN ${escapeAttr(navPin)}</span>
        </div>
        <h3 class="lot-card__title">
          <a href="live-room.html?room=${safeNavPin}">${room.title}</a>
        </h3>

        <div class="lot-card__data-strip">
          <div class="lot-card__data-col">
            <div class="lot-card__data-label">${isWaiting ? 'Giá khởi điểm' : 'Giá hiện tại'}</div>
            <div class="lot-card__price price-val font-mono">${formattedPrice}</div>
          </div>
          <div class="lot-card__data-col lot-card__data-timer-col">
            <div class="lot-card__data-label">${isWaiting ? 'Thời lượng' : 'Thời gian'}</div>
            <div class="lot-card__timer">${timeStr}</div>
          </div>
        </div>

        <a href="live-room.html?room=${safeNavPin}" class="lot-card__action-btn">
          <span>Vào Phòng Đấu Giá</span>
          <svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </a>
      </div>
    </article>
  `;
}

export function updateLotCardTimers(rooms) {
  (rooms || []).forEach(function (r) {
    var key = r.roomPin || r.roomId;
    var cards = document.querySelectorAll('.lot-card[data-room-pin="' + key + '"]');
    cards.forEach(function (card) {
      var timerEl = card.querySelector('.lot-card__timer');
      if (!timerEl) return;
      var effStatus =
        typeof getLotStatus === 'function'
          ? getLotStatus(r)
          : r.status === 'PENDING_APPROVAL'
            ? 'WAITING'
            : r.status;
      if (effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL') {
        timerEl.textContent = 'Chờ khai mạc';
      } else if (effStatus === 'ENDED') {
        timerEl.textContent = 'Đã kết thúc';
      } else if (r.endTime) {
        var diff = Math.max(0, new Date(r.endTime).getTime() - Date.now());
        var totalSec = Math.floor(diff / 1000);
        var m = Math.floor(totalSec / 60);
        var s = totalSec % 60;
        timerEl.textContent = (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
      }
    });
  });
}
