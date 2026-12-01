/**
 * System Notification Modal Handlers
 * Handles categorized notifications (3 colors: red / green / gold) and deep-links.
 */

import { showToast, showConfirmModal } from '../../core/utils.js';

const CATEGORY_LABELS = {
  auction: 'Đấu giá trực tiếp',
  finance: 'Tài chính & Ví Escrow',
  watchlist: 'Theo dõi (Watchlist)',
  seller: 'Người bán (Seller)',
  system: 'Hệ thống & Quản trị',
};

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

function getNotifVisual(n) {
  const tone =
    n.color === 'red' || n.type === 'error'
      ? 'red'
      : n.color === 'green' || n.type === 'success'
        ? 'green'
        : 'gold';

  if (tone === 'red') {
    return {
      color: '#EF4444',
      iconSvg:
        '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>',
    };
  }
  if (tone === 'green') {
    return {
      color: '#10B981',
      iconSvg:
        '<circle cx="12" cy="12" r="10"></circle><polyline points="9 12 11 14 15 10"></polyline>',
    };
  }
  return {
    color: '#F59E0B',
    iconSvg:
      '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
  };
}

export function setupNotificationsHandlers() {
  window.openNotificationLink = function (notifId, encodedLink) {
    const store = window.AureliaApp || window.AuctionStore;
    if (store && notifId && typeof store.markNotifAsRead === 'function') {
      store.markNotifAsRead(notifId);
    }
    window.closeModal('modal-notifications');
    if (typeof window.renderHeader === 'function') window.renderHeader();
    const target = encodedLink ? decodeURIComponent(encodedLink) : '';
    if (target) {
      window.location.assign(target);
    }
  };

  window.openNotificationsModal = function () {
    const store = window.AureliaApp || window.AuctionStore;
    const listEl = document.getElementById('modal-notifs-list');
    if (store && listEl) {
      const notifs = store.getNotifications();
      if (!notifs || notifs.length === 0) {
        listEl.innerHTML = `
          <div style="padding: 32px 20px; text-align: center; color: var(--text-muted);">
            <svg viewBox="0 0 24 24" style="width: 36px; height: 36px; stroke: #94A3B8; fill: none; margin: 0 auto 10px auto; display: block;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            <div style="font-size: 0.88rem; font-weight: 600; color: var(--text-primary); margin-bottom: 4px;">Hiện chưa có thông báo mới</div>
            <div style="font-size: 0.75rem; color: var(--text-secondary);">Mọi biến động nạp rút tiền, ký quỹ Escrow và trả giá trực tiếp sẽ xuất hiện tại đây.</div>
          </div>
        `;
      } else {
        listEl.innerHTML = notifs
          .map((n) => {
            const { color, iconSvg } = getNotifVisual(n);
            const catLabel = CATEGORY_LABELS[n.category] || 'Hệ thống';
            const hasLink = Boolean(n.link);
            const encodedLink = hasLink ? encodeURIComponent(n.link) : '';
            const safeId = String(n.id || '').replace(/'/g, "\\'");
            const interactiveAttrs = hasLink
              ? ` onclick="window.openNotificationLink('${safeId}', '${encodedLink}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.openNotificationLink('${safeId}', '${encodedLink}');}"`
              : '';

            return `
              <div${interactiveAttrs} style="background: var(--bg-surface); border: 1px solid var(--border-color); border-left: 4px solid ${color}; border-radius: 8px; padding: 12px 14px; display: flex; gap: 12px; align-items: flex-start; box-shadow: var(--shadow-sm);${hasLink ? ' cursor: pointer;' : ''}">
                <div style="color: ${color}; flex-shrink: 0; margin-top: 2px; display: flex; align-items: center; gap: 6px;">
                  ${!n.read ? `<span style="width: 7px; height: 7px; border-radius: 50%; background: ${color}; display: inline-block;"></span>` : ''}
                  <svg viewBox="0 0 24 24" style="width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 2;">${iconSvg}</svg>
                </div>
                <div style="flex: 1; min-width: 0;">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px;">
                    <span style="font-size: 0.66rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: ${color};">${catLabel}</span>
                    <span style="font-size: 0.68rem; color: var(--text-muted); font-family: var(--font-mono);">${formatNotifTime(n)}</span>
                  </div>
                  <div style="font-size: 0.85rem; color: var(--text-primary); font-weight: 700; margin-bottom: 3px;">${n.title}</div>
                  <div style="font-size: 0.78rem; color: var(--text-secondary); line-height: 1.45;">${n.message}</div>
                  ${hasLink ? `<div style="margin-top: 6px; font-size: 0.72rem; font-weight: 600; color: ${color};">Xem chi tiết &rarr;</div>` : ''}
                </div>
              </div>
            `;
          })
          .join('');
      }
    }

    if (
      store &&
      typeof store.getUnreadNotifCount === 'function' &&
      store.getUnreadNotifCount() > 0 &&
      typeof store.markNotifsAsRead === 'function'
    ) {
      store.markNotifsAsRead();
      const badge = document.getElementById('notif-badge');
      if (badge) badge.style.display = 'none';
    }

    window.openModal('modal-notifications');
  };

  window.markAllNotifsRead = function () {
    const store = window.AureliaApp || window.AuctionStore;
    if (store && typeof store.markNotifsAsRead === 'function') {
      store.markNotifsAsRead();
      const badge = document.getElementById('notif-badge');
      if (badge) badge.style.display = 'none';
      if (window.showToast) window.showToast('Thành Công', 'Đã đánh dấu tất cả thông báo là đã đọc.', 'success', 2000);
      window.openNotificationsModal();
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
      const badge = document.getElementById('notif-badge');
      if (badge) badge.style.display = 'none';
      showToast('Đã Xóa', 'Đã xóa toàn bộ lịch sử thông báo.', 'info', 2000);
      window.openNotificationsModal();
    }
  };
}
