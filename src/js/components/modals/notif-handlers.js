/**
 * Notification Popover Handlers
 * Flat list, de-saturated icons differentiated by shape, filter tabs (All | Unread),
 * clean typography hierarchy, and popover positioning anchored beneath #notif-bell-btn.
 */

import { showToast, showConfirmModal } from '../../core/utils.js';

const CATEGORY_LABELS = {
  auction: 'Đấu giá trực tiếp',
  finance: 'Tài chính',
  watchlist: 'Theo dõi',
  seller: 'Người bán',
  system: 'Hệ thống',
};

let activeFilter = 'all';
let popoverOpen = false;
let globalListenersBound = false;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNotifTime(n) {
  if (n && n.timestamp) {
    const diffSec = Math.max(0, Math.floor((Date.now() - Number(n.timestamp)) / 1000));
    if (diffSec < 60) return 'Vừa xong';
    if (diffSec < 3600) return Math.floor(diffSec / 60) + ' phút trước';
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + ' giờ trước';
    return new Date(Number(n.timestamp)).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  }
  return (n && n.time) || 'Vừa xong';
}

function isUrgentNotif(n) {
  if (!n) return false;
  if (n.color === 'red' || n.type === 'error') return true;
  const title = String(n.title || '').toLowerCase();
  return title.includes('vượt giá') || title.includes('bị hủy') || title.includes('từ chối') || title.includes('chưa đủ');
}

function getNotifIconSvg(n) {
  const title = String(n?.title || '').toLowerCase();
  const msg = String(n?.message || '').toLowerCase();
  const cat = String(n?.category || '').toLowerCase();

  // Won / Triumph -> Trophy icon
  if (title.includes('trúng đấu giá') || title.includes('thắng phiên') || title.includes('chốt thành công')) {
    return '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path>';
  }

  // Outbid / Urgent Warning -> Alert arrow / triangle icon
  if (isUrgentNotif(n)) {
    return '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>';
  }

  // Finance / Wallet / Escrow / Refund -> Wallet icon
  if (
    cat === 'finance' ||
    title.includes('nạp tiền') ||
    title.includes('ký quỹ') ||
    title.includes('hoàn tiền') ||
    title.includes('tất toán') ||
    msg.includes('ví khả dụng')
  ) {
    return '<rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line>';
  }

  // Watchlist -> Heart / Bookmark icon
  if (cat === 'watchlist') {
    return '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>';
  }

  // Default -> Clean Bell icon
  return '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>';
}

/**
 * Format notification message cleanly:
 * - Strip square brackets `[Lot Title]` and bold the lot name in bright primary text.
 * - Bold currency values (e.g. `20.099.999.999 ₫` or `1.500.000 đ`) in bright primary text.
 */
function formatNotifMessageHtml(rawMessage) {
  const escaped = escapeHtml(rawMessage || '');
  // 1. Replace [Item Name] -> <strong>Item Name</strong> (no square brackets)
  let formatted = escaped.replace(/\[([^\]]+)\]/g, '<strong class="notif-item__em">$1</strong>');
  // 2. Replace quoted "Item Name" -> <strong>Item Name</strong>
  formatted = formatted.replace(/&quot;([^&]{2,80})&quot;/g, '<strong class="notif-item__em">$1</strong>');
  // 3. Highlight currency figures (e.g. 20.099.999.999 ₫ / 1.500.000 đ / 500,000 VND) outside existing tags
  formatted = formatted.replace(
    /(<strong class="notif-item__em">.*?<\/strong>)|(\d{1,3}(?:[.,]\d{3})*(?:\s?(?:₫|đ|VNĐ|VND)))/gi,
    (match, existingTag, amount) => {
      if (existingTag) return existingTag;
      return `<strong class="notif-item__em">${amount}</strong>`;
    }
  );
  return formatted;
}

function positionNotifPopover() {
  const popover = document.getElementById('modal-notifications');
  if (!popover || !popoverOpen) return;
  const bellBtn = document.getElementById('notif-bell-btn');
  const viewportW = window.innerWidth || document.documentElement.clientWidth || 1280;
  const margin = 12;

  if (bellBtn) {
    const rect = bellBtn.getBoundingClientRect();
    const popWidth = Math.min(410, viewportW - margin * 2);
    const idealLeft = rect.right - popWidth;
    const clampedLeft = Math.max(margin, Math.min(idealLeft, viewportW - popWidth - margin));
    const top = Math.max(8, rect.bottom + 8);
    popover.style.width = popWidth + 'px';
    popover.style.top = top + 'px';
    popover.style.left = clampedLeft + 'px';
    popover.style.right = 'auto';
  } else {
    const popWidth = Math.min(410, viewportW - margin * 2);
    popover.style.width = popWidth + 'px';
    popover.style.top = '72px';
    popover.style.left = Math.max(margin, viewportW - popWidth - margin) + 'px';
    popover.style.right = 'auto';
  }
}

function syncHeaderBellBadge(unreadCount) {
  const badge = document.getElementById('notif-badge');
  if (badge) {
    badge.textContent = String(unreadCount);
    badge.style.display = unreadCount > 0 ? 'inline-flex' : 'none';
  }
  const bellBtn = document.getElementById('notif-bell-btn');
  if (bellBtn) {
    bellBtn.setAttribute('aria-expanded', popoverOpen ? 'true' : 'false');
    bellBtn.classList.toggle('is-popover-open', popoverOpen);
  }
}

function renderNotificationsList() {
  const store = window.AureliaApp || window.AuctionStore;
  const listEl = document.getElementById('modal-notifs-list');
  const clearBarEl = document.getElementById('notif-popover-clear-bar');
  const tabAllEl = document.getElementById('notif-tab-all');
  const tabUnreadEl = document.getElementById('notif-tab-unread');
  const unreadCountEl = document.getElementById('notif-tab-unread-count');
  const markAllBtn = document.getElementById('btn-notif-mark-all');
  if (!store || !listEl) return;

  const allNotifs = store.getNotifications ? (store.getNotifications() || []) : [];
  const unreadNotifs = allNotifs.filter((n) => !n.read);
  const unreadCount = unreadNotifs.length;

  syncHeaderBellBadge(unreadCount);

  if (unreadCountEl) {
    unreadCountEl.textContent = `(${unreadCount})`;
  }
  if (tabAllEl) {
    const isAll = activeFilter === 'all';
    tabAllEl.classList.toggle('is-active', isAll);
    tabAllEl.setAttribute('aria-selected', isAll ? 'true' : 'false');
  }
  if (tabUnreadEl) {
    const isUnread = activeFilter === 'unread';
    tabUnreadEl.classList.toggle('is-active', isUnread);
    tabUnreadEl.setAttribute('aria-selected', isUnread ? 'true' : 'false');
  }
  if (markAllBtn) {
    markAllBtn.disabled = unreadCount === 0;
  }
  if (clearBarEl) {
    clearBarEl.hidden = allNotifs.length === 0;
  }

  const displayed = activeFilter === 'unread' ? unreadNotifs : allNotifs;

  if (displayed.length === 0) {
    const isFilteredEmpty = activeFilter === 'unread' && allNotifs.length > 0;
    listEl.innerHTML = `
      <div class="notif-empty">
        <div class="notif-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
        </div>
        <div class="notif-empty__title">${isFilteredEmpty ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}</div>
        <div class="notif-empty__desc">${isFilteredEmpty ? 'Bạn đã xem toàn bộ thông báo gần đây.' : 'Mọi biến động trả giá, ký quỹ và thanh toán sẽ xuất hiện tại đây.'}</div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = displayed
    .map((n) => {
      const catLabel = CATEGORY_LABELS[n.category] || 'Hệ thống';
      const urgent = isUrgentNotif(n);
      const isRead = Boolean(n.read);
      const iconSvg = getNotifIconSvg(n);
      const safeId = escapeHtml(String(n.id || '')).replace(/'/g, "\\'");
      const encodedLink = n.link ? encodeURIComponent(n.link) : '';
      const dotHtml = !isRead
        ? `<span class="notif-item__dot ${urgent ? 'notif-item__dot--urgent' : 'notif-item__dot--unread'}" aria-label="${urgent ? 'Cảnh báo chưa đọc' : 'Chưa đọc'}"></span>`
        : '';

      return `
        <div
          class="notif-item ${isRead ? 'is-read' : 'is-unread'}"
          role="button"
          tabindex="0"
          onclick="window.openNotificationLink('${safeId}', '${encodedLink}')"
          onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.openNotificationLink('${safeId}', '${encodedLink}');}"
        >
          <div class="notif-item__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">${iconSvg}</svg>
          </div>
          <div class="notif-item__content">
            <div class="notif-item__row1">
              <span class="notif-item__title">${escapeHtml(n.title || 'Thông báo')}</span>
              <span class="notif-item__time-wrap">
                <span class="notif-item__time">${escapeHtml(formatNotifTime(n))}</span>
                ${dotHtml}
              </span>
            </div>
            <div class="notif-item__body">${formatNotifMessageHtml(n.message || '')}</div>
            <div class="notif-item__meta">${escapeHtml(catLabel)}</div>
          </div>
        </div>
      `;
    })
    .join('');
}

function closePopover() {
  const popover = document.getElementById('modal-notifications');
  popoverOpen = false;
  if (popover) {
    popover.classList.remove('is-open');
    popover.setAttribute('aria-hidden', 'true');
  }
  const bellBtn = document.getElementById('notif-bell-btn');
  if (bellBtn) {
    bellBtn.setAttribute('aria-expanded', 'false');
    bellBtn.classList.remove('is-popover-open');
  }
}

function openPopover() {
  const popover = document.getElementById('modal-notifications');
  if (!popover) return;
  if (typeof window.closeWatchlistPopover === 'function') window.closeWatchlistPopover();
  if (typeof window.closeWalletPopover === 'function') window.closeWalletPopover();
  popoverOpen = true;
  renderNotificationsList();
  popover.classList.add('is-open');
  popover.setAttribute('aria-hidden', 'false');
  positionNotifPopover();
}

export function setupNotificationsHandlers() {
  if (!globalListenersBound && typeof document !== 'undefined') {
    globalListenersBound = true;

    document.addEventListener('click', (event) => {
      if (!popoverOpen) return;
      const popover = document.getElementById('modal-notifications');
      const bellBtn = document.getElementById('notif-bell-btn');
      if (popover && popover.contains(event.target)) return;
      if (bellBtn && bellBtn.contains(event.target)) return;
      // Ignore clicks inside confirm dialog when confirming "Xóa hết"
      if (event.target.closest && event.target.closest('#modal-confirm-dialog')) return;
      closePopover();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && popoverOpen) {
        closePopover();
        const bellBtn = document.getElementById('notif-bell-btn');
        if (bellBtn) bellBtn.focus({ preventScroll: true });
      }
    });

    window.addEventListener('resize', () => {
      if (popoverOpen) positionNotifPopover();
    });

    window.addEventListener('scroll', () => {
      if (popoverOpen) positionNotifPopover();
    }, { passive: true });
  }

  window.closeNotificationsPopover = closePopover;

  window.setNotifFilter = function (filterKey) {
    activeFilter = filterKey === 'unread' ? 'unread' : 'all';
    renderNotificationsList();
  };

  window.openNotificationLink = function (notifId, encodedLink) {
    const store = window.AureliaApp || window.AuctionStore;
    if (store && notifId && typeof store.markNotifAsRead === 'function') {
      store.markNotifAsRead(notifId);
    }
    const target = encodedLink ? decodeURIComponent(encodedLink) : '';
    if (target) {
      closePopover();
      if (typeof window.renderHeader === 'function') window.renderHeader();
      window.location.assign(target);
    } else {
      renderNotificationsList();
    }
  };

  window.openNotificationsModal = function (forceOpen) {
    if (popoverOpen && forceOpen !== true) {
      closePopover();
      return;
    }
    openPopover();
  };

  window.markAllNotifsRead = function () {
    const store = window.AureliaApp || window.AuctionStore;
    if (store && typeof store.markNotifsAsRead === 'function') {
      store.markNotifsAsRead();
      renderNotificationsList();
      if (window.showToast) {
        window.showToast('Đã cập nhật', 'Đã đánh dấu tất cả thông báo là đã đọc.', 'success', 2000);
      }
    }
  };

  window.clearAllNotifs = async function () {
    const ok = await showConfirmModal({
      title: 'Xóa tất cả thông báo',
      message: 'Bạn có chắc chắn muốn xóa toàn bộ lịch sử thông báo không?',
      confirmText: 'Xóa tất cả',
      cancelText: 'Hủy bỏ',
      variant: 'danger'
    });
    if (ok) {
      window.AureliaApp.clearNotifications();
      activeFilter = 'all';
      renderNotificationsList();
      showToast('Đã xóa', 'Đã xóa toàn bộ lịch sử thông báo.', 'info', 2000);
    }
  };
}
