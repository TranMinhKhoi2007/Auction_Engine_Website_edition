/**
 * AUCTION ENGINE - MODAL: MODAL-NOTIFICATIONS
 */

export function renderNotificationsModal() {
  return `<div class="modal" id="modal-notifications" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-notifications')"></div>
      <div class="modal__container" style="max-width: 520px;">
        <div class="modal__header" style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(5, 150, 105, 0.12); display: flex; align-items: center; justify-content: center; color: #059669;">
              <svg viewBox="0 0 24 24" style="width: 17px; height: 17px; stroke: currentColor; fill: none; stroke-width: 2;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            </div>
            <div>
              <h3 class="modal__title" style="margin: 0; font-size: 1.05rem;">Thông Báo Hệ Thống</h3>
              <p style="margin: 2px 0 0 0; font-size: 0.72rem; color: var(--text-muted);">Biến động giá, khớp lệnh và chứng thực ký quỹ</p>
            </div>
          </div>
          <button type="button" class="modal__close" onclick="window.closeModal('modal-notifications')">&times;</button>
        </div>
        <div class="modal__body" style="padding: 18px 24px; max-height: 55vh; overflow-y: auto;">
          <div id="modal-notifs-list" style="display: flex; flex-direction: column; gap: 10px;">
            <!-- Populated via openNotificationsModal -->
          </div>
        </div>
        <div class="modal__footer" style="padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; background: var(--bg-subtle);">
          <div style="display: flex; gap: 8px;">
            <button type="button" class="btn btn-outline" onclick="window.markAllNotifsRead()" style="font-size: 0.78rem; padding: 6px 14px;">
              Đánh Dấu Đã Đọc
            </button>
            <button type="button" class="btn btn-outline" onclick="window.clearAllNotifs()" style="font-size: 0.78rem; padding: 6px 14px; color: #EF4444; border-color: rgba(239, 68, 68, 0.3);">
              Xóa Hết
            </button>
          </div>
          <button type="button" class="btn btn-primary" onclick="window.closeModal('modal-notifications')" style="font-size: 0.78rem; padding: 6px 16px;">
            Đóng
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         MODAL 9: WATCHLIST DIALOG (Danh Sách Phiên Đang Theo Dõi)
         ======================================================================= -->`;
}

export default renderNotificationsModal;
