/**
 * AUCTION ENGINE - NOTIFICATION POPOVER DROPDOWN
 * Flat de-saturated notification center anchored directly beneath the navbar bell button.
 */

export function renderNotificationsModal() {
  return `<div
      class="notif-popover"
      id="modal-notifications"
      aria-hidden="true"
      role="dialog"
      aria-label="Thông báo"
    >
      <div class="notif-popover__header">
        <div class="notif-popover__top">
          <h3 class="notif-popover__title">Thông báo</h3>
          <div class="notif-popover__header-actions">
            <button
              type="button"
              id="btn-notif-mark-all"
              class="notif-popover__text-btn"
              onclick="window.markAllNotifsRead()"
            >
              Đánh dấu đã đọc
            </button>
            <button
              type="button"
              class="notif-popover__close"
              aria-label="Đóng thông báo"
              onclick="window.closeNotificationsPopover()"
            >&times;</button>
          </div>
        </div>

        <div class="notif-popover__tabs" role="tablist" aria-label="Lọc thông báo">
          <button
            type="button"
            role="tab"
            id="notif-tab-all"
            class="notif-popover__tab is-active"
            aria-selected="true"
            onclick="window.setNotifFilter('all')"
          >
            Tất cả
          </button>
          <button
            type="button"
            role="tab"
            id="notif-tab-unread"
            class="notif-popover__tab"
            aria-selected="false"
            onclick="window.setNotifFilter('unread')"
          >
            Chưa đọc <span id="notif-tab-unread-count">(0)</span>
          </button>
        </div>
      </div>

      <div class="notif-popover__body">
        <div id="modal-notifs-list" class="notif-list">
          <!-- Populated via renderNotificationsList -->
        </div>
      </div>

      <div class="notif-popover__subtle-bar" id="notif-popover-clear-bar" hidden>
        <button
          type="button"
          class="notif-popover__clear-link"
          onclick="window.clearAllNotifs()"
        >
          Xóa hết
        </button>
      </div>
    </div>

    <!-- =======================================================================
         MODAL 9: WATCHLIST DIALOG (Danh Sách Phiên Đang Theo Dõi)
         ======================================================================= -->`;
}

export default renderNotificationsModal;
