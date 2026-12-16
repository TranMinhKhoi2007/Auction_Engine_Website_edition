import { catalogPhoto } from '../core/catalog-photo.js';
import { getLotStatus, generateFallbackSVG } from '../core/utils.js';
import { resolveCategoryDisplayName } from '../core/categories.js';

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
  const displayCat = resolveCategoryDisplayName(
    room.category,
    room.categoryName,
    store && typeof store.getCategories === 'function' ? store.getCategories() : []
  );
  const jsCat = escapeJsSingleQuoted(displayCat);
  const safeTitle = escapeAttr(room.title || '');
  const safeCatText = escapeAttr(displayCat);

  const effStatus =
    typeof getLotStatus === 'function'
      ? getLotStatus(room)
      : room.status === 'PENDING_APPROVAL'
        ? 'WAITING'
        : room.status;

  let statusBadge = 'badge--waiting';
  let statusText = 'SẮP MỞ SÀN';
  if (effStatus === 'LIVE') {
    statusBadge = 'badge--live';
    statusText = 'ĐANG DIỄN RA';
  } else if (effStatus === 'ENDED') {
    statusBadge = 'badge--ended';
    statusText = 'ĐÃ KẾT THÚC';
  }

  const isWaiting = effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL';
  const isEnded = effStatus === 'ENDED';
  const roomBidsCount =
    store && typeof store.getBids === 'function' ? store.getBids(room.roomId).length : 0;
  const hasWinningOrAnyBid = Boolean(
    roomBidsCount > 0 ||
      room.settleOutcome === 'SOLD' ||
      room.winnerUid ||
      room.leaderUid ||
      (room.finalPrice != null && Number(room.finalPrice) > 0)
  );
  const isEndedNoBids = isEnded && (room.settleOutcome === 'NO_BIDS' || !hasWinningOrAnyBid);

  let timeStr = isEndedNoBids ? 'Không có người mua' : 'Đã kết thúc';
  if (isWaiting) {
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

  const displayPrice = isEnded
    ? isEndedNoBids
      ? room.startPrice || 0
      : room.finalPrice || room.currentPrice || room.startPrice || 0
    : isWaiting
      ? room.startPrice || 0
      : room.currentPrice || room.startPrice || 0;
  const formattedPrice =
    store && typeof store.formatCurrency === 'function'
      ? store.formatCurrency(displayPrice)
      : String(displayPrice);
  const priceLabel = isWaiting || isEndedNoBids ? 'Giá khởi điểm' : isEnded ? 'Giá chốt' : 'Giá hiện tại';

  const likedArr = Array.isArray(room.likedBy) ? room.likedBy : [];
  const likesCount = room.isNewCreated
    ? likedArr.length
    : typeof room.baseLikes === 'number' && !Number.isNaN(room.baseLikes)
      ? room.baseLikes + likedArr.length
      : typeof room.likesCount === 'number' && !Number.isNaN(room.likesCount)
        ? room.likesCount
        : likedArr.length;

  const currentUser =
    store && typeof store.getCurrentUser === 'function' ? store.getCurrentUser() : null;
  const isOwnRoom = Boolean(
    currentUser &&
      room &&
      room.sellerId &&
      String(currentUser.uid) === String(room.sellerId)
  );
  const isHearted =
    !isOwnRoom &&
    (watchlist.indexOf(room.roomId) > -1 || watchlist.indexOf(room.roomPin) > -1);
  const showOwnBadge = isOwnRoom;
  const topRightControlHtml = isOwnRoom
    ? showOwnBadge
      ? `<span class="lot-card-own-badge" title="Phiên đấu giá do bạn tạo">Phiên của bạn</span>`
      : ''
    : `<button type="button" class="lot-card-heart-btn ${isHearted ? 'active' : ''}" data-room-id="${safeIdAttr}" title="Lưu vào danh sách theo dõi" aria-label="Lưu vào danh sách theo dõi">
        <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
      </button>`;
  const inlineListControlHtml = isOwnRoom
    ? showOwnBadge
      ? `<span class="lot-card-own-badge lot-card-own-badge--inline" title="Phiên đấu giá do bạn tạo">Phiên của bạn</span>`
      : ''
    : `<button type="button" class="lot-card-heart-btn lot-card-heart-btn--inline ${isHearted ? 'active' : ''}" data-room-id="${safeIdAttr}" title="Lưu vào danh sách theo dõi" aria-label="Lưu vào danh sách theo dõi">
        <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
      </button>`;
  const likesHtml = likesCount > 0
    ? `<span class="lot-card__likes" title="${likesCount} lượt quan tâm">
        <svg class="lot-card__likes-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        <span class="lot-card__likes-count">${likesCount}</span>
      </span>`
    : '';

  const adminDelBtn = isAdmin
    ? `<button type="button" class="lot-card-admin-del-btn" data-room-id="${safeIdAttr}" data-room-title="${safeTitle}" title="Xóa phiên này (Quyền Admin)" aria-label="Xóa phiên ${safeTitle}">
        <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
        <span class="lot-card-admin-del-text">Xóa (Admin)</span>
      </button>`
    : '';

  const actionBtnHtml = isEnded
    ? `<a href="live-room.html?room=${safeNavPin}" class="lot-card__action-btn lot-card__action-btn--ended">
          <span>Xem Kết Quả</span>
        </a>`
    : `<a href="live-room.html?room=${safeNavPin}" class="lot-card__action-btn">
          <span>Vào Phòng Đấu Giá</span>
          <svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </a>`;

  return `
    <article class="lot-card" data-room-pin="${escapeAttr(room.roomPin || idOrPin)}">
      <div class="lot-card__media">
        <img src="${escapeAttr(imgUrl)}" alt="${safeTitle}" class="lot-card__img" loading="lazy" onerror="if (window.handleImgError) window.handleImgError(this, '${jsTitle}', '${jsCat}');">
        <div class="lot-card__top-overlay">
          <span class="badge ${statusBadge}">${statusText}</span>
          ${topRightControlHtml ? `<span class="lot-card__media-control">${topRightControlHtml}</span>` : ''}
        </div>
        ${adminDelBtn}
      </div>

      <div class="lot-card__body">
        <div class="lot-card__meta-row">
          <div class="lot-card__meta-left">
            <span class="lot-card__category">${safeCatText}</span>
            ${likesHtml}
          </div>
          <span class="badge lot-card-pin-badge">#PIN ${escapeAttr(navPin)}</span>
          ${inlineListControlHtml ? `<span class="lot-card__list-control">${inlineListControlHtml}</span>` : ''}
        </div>
        <h3 class="lot-card__title">
          <a href="live-room.html?room=${safeNavPin}">${room.title}</a>
        </h3>

        <div class="lot-card__data-strip">
          <div class="lot-card__data-col">
            <div class="lot-card__data-label">${priceLabel}</div>
            <div class="lot-card__price price-val font-mono">${formattedPrice}</div>
          </div>
          <div class="lot-card__data-col lot-card__data-timer-col">
            <div class="lot-card__data-label">${isWaiting ? 'Thời lượng' : 'Thời gian'}</div>
            <div class="lot-card__timer${isEndedNoBids ? ' lot-card__timer--muted' : ''}">${timeStr}</div>
          </div>
        </div>

        ${actionBtnHtml}
      </div>
    </article>
  `;
}

export function updateLotCardTimers(rooms, store) {
  let activeStore = store || (typeof window !== 'undefined' ? (window.AureliaApp || window.AuctionStore) : null);
  (rooms || []).forEach(function (r) {
    let key = r.roomPin || r.roomId;
    let cards = document.querySelectorAll('.lot-card[data-room-pin="' + key + '"]');
    cards.forEach(function (card) {
      let timerEl = card.querySelector('.lot-card__timer');
      if (!timerEl) return;
      let effStatus =
        typeof getLotStatus === 'function'
          ? getLotStatus(r)
          : r.status === 'PENDING_APPROVAL'
            ? 'WAITING'
            : r.status;
      if (effStatus === 'WAITING' || effStatus === 'PENDING_APPROVAL') {
        timerEl.textContent = 'Chờ khai mạc';
        timerEl.classList.remove('lot-card__timer--muted');
      } else if (effStatus === 'ENDED') {
        let bidsLen =
          activeStore && typeof activeStore.getBids === 'function'
            ? activeStore.getBids(r.roomId).length
            : 0;
        let hadBids = Boolean(
          bidsLen > 0 ||
            r.settleOutcome === 'SOLD' ||
            r.winnerUid ||
            r.leaderUid ||
            (r.finalPrice != null && Number(r.finalPrice) > 0)
        );
        let noBuyer = r.settleOutcome === 'NO_BIDS' || !hadBids;
        timerEl.textContent = noBuyer ? 'Không có người mua' : 'Đã kết thúc';
        timerEl.classList.toggle('lot-card__timer--muted', noBuyer);
      } else if (r.endTime) {
        let diff = Math.max(0, new Date(r.endTime).getTime() - Date.now());
        let totalSec = Math.floor(diff / 1000);
        let m = Math.floor(totalSec / 60);
        let s = totalSec % 60;
        timerEl.textContent = (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
        timerEl.classList.remove('lot-card__timer--muted');
      }
    });
  });
}
