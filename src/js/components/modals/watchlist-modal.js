/**
 * AUCTION ENGINE - WATCHLIST POPOVER DROPDOWN (Flat De-saturated Design)
 * Drops down directly beneath the Navbar Heart button (#wishlist-btn).
 */

export function renderWatchlistModal() {
  return `<div class="wl-popover" id="modal-watchlist" aria-hidden="true" role="dialog" aria-label="Danh sách theo dõi">
      <div class="wl-popover__header">
        <h3 class="wl-popover__title">Danh sách theo dõi</h3>
        <button type="button" class="wl-popover__close" onclick="window.closeWatchlistPopover()" aria-label="Đóng danh sách theo dõi">&times;</button>
      </div>

      <div class="wl-popover__body">
        <div id="modal-watchlist-items" class="wl-list">
          <!-- Populated via openWatchlistModal -->
        </div>

        <div id="modal-watchlist-empty" class="wl-empty" hidden>
          <div class="wl-empty__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
          </div>
          <div class="wl-empty__title">Chưa theo dõi phiên nào</div>
          <div class="wl-empty__desc">Bấm biểu tượng trái tim trên thẻ đấu giá để lưu và theo dõi nhanh.</div>
        </div>
      </div>

      <div class="wl-popover__footer">
        <a href="dashboard.html?tab=watchlist" class="wl-popover__manage-link" onclick="window.closeWatchlistPopover()">
          Quản lý trong Không gian cá nhân &rarr;
        </a>
      </div>
    </div>

    <!-- =======================================================================
         MODAL 10: ADMIN REJECT REASON
         ======================================================================= -->`;
}

export default renderWatchlistModal;
