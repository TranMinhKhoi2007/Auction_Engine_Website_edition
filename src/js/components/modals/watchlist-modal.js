/**
 * AUCTION ENGINE - MODAL: MODAL-WATCHLIST
 */

export function renderWatchlistModal() {
  return `<div class="modal" id="modal-watchlist" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-watchlist')"></div>
      <div class="modal__container" style="max-width: 580px;">
        <div class="modal__header" style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(220, 38, 38, 0.12); display: flex; align-items: center; justify-content: center; color: #DC2626;">
              <svg viewBox="0 0 24 24" style="width: 17px; height: 17px; stroke: currentColor; fill: #DC2626; stroke-width: 2;"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            </div>
            <div>
              <h3 class="modal__title" style="margin: 0; font-size: 1.05rem;">Danh Sách Theo Dõi (Watchlist)</h3>
              <p style="margin: 2px 0 0 0; font-size: 0.72rem; color: var(--text-muted);">Các phiên đấu giá bạn đã bấm trái tim lưu lại</p>
            </div>
          </div>
          <button type="button" class="modal__close" onclick="window.closeModal('modal-watchlist')">&times;</button>
        </div>
        <div class="modal__body" style="padding: 18px 24px; max-height: 55vh; overflow-y: auto;">
          <div id="modal-watchlist-items" style="display: flex; flex-direction: column; gap: 12px;">
            <!-- Populated via openWatchlistModal -->
          </div>
          <div id="modal-watchlist-empty" style="display: none; padding: 36px 20px; text-align: center;">
            <svg viewBox="0 0 24 24" style="width: 40px; height: 40px; color: #94A3B8; margin: 0 auto 10px auto; display: block; stroke: currentColor; fill: none;"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            <div style="font-weight: 700; font-size: 0.95rem; color: var(--text-primary); margin-bottom: 4px;">Chưa có vật phẩm nào</div>
            <div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 14px;">Bấm biểu tượng trái tim trên thẻ đấu giá để lưu lại theo dõi nhanh.</div>
            <a href="auctions.html" class="btn btn-primary" onclick="window.closeModal('modal-watchlist')" style="font-size: 0.78rem;">Khám Phá Sàn Đấu Giá</a>
          </div>
        </div>
        <div class="modal__footer" style="padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; background: var(--bg-subtle);">
          <a href="dashboard.html?tab=watchlist" class="btn btn-outline" onclick="window.closeModal('modal-watchlist')" style="font-size: 0.78rem; padding: 6px 14px;">
            Quản Lý Trong Không Gian Cá Nhân &rarr;
          </a>
          <button type="button" class="btn btn-primary" onclick="window.closeModal('modal-watchlist')" style="font-size: 0.78rem; padding: 6px 16px;">
            Đóng
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         MODAL 10: ADMIN REJECT REASON
         ======================================================================= -->`;
}

export default renderWatchlistModal;
