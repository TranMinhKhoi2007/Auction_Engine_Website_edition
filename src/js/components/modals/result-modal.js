/**
 * AUCTION ENGINE - MODAL: MODAL-AUCTION-RESULT
 */

export function renderAuctionResultModal() {
  return `<div class="modal" id="modal-auction-result" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-auction-result')"></div>
      <div class="modal__container" style="max-width: 600px;">
        <div class="modal__header" style="background: var(--bg-canvas);">
          <div>
            <div style="font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.16em; color: var(--text-muted); font-weight: 700;">AUCTIONENGINE Fine Auctions &bull; Official Protocol</div>
            <h3 class="modal__title" style="margin-top: 2px;">Biên Bản Xác Nhận Kết Quả Đấu Giá</h3>
          </div>
          <button class="modal__close" onclick="window.closeModal('modal-auction-result')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body" id="modal-result-print-area">
          <div style="display: flex; align-items: center; gap: 12px; margin-bottom: var(--space-4); padding: 12px 16px; background: var(--bg-subtle); border-radius: var(--radius-sm); border-left: 3px solid var(--accent-bid);">
            <svg id="result-status-icon" style="width: 22px; height: 22px; color: var(--accent-bid); flex-shrink: 0;" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            <div>
              <div id="result-headline" style="font-weight: 700; color: var(--text-primary); font-size: 0.92rem;">Phiên đấu giá đã kết thúc thành công</div>
              <div id="result-subline" style="font-size: 0.72rem; color: var(--text-secondary);">Giao dịch được đối soát và bảo hiểm toàn phần theo quy chuẩn sàn đấu giá quốc tế.</div>
            </div>
          </div>

          <table class="result-table">
            <tbody>
              <tr>
                <td>Mã Phiên Đấu Giá</td>
                <td id="result-room-pin" class="font-mono" style="font-weight: 700; color: var(--accent-primary);">------</td>
              </tr>
              <tr>
                <td>Tài Sản Đấu Giá</td>
                <td id="result-lot-title" style="font-weight: 600;">---</td>
              </tr>
              <tr>
                <td>Trạng Thái Kết Thúc</td>
                <td id="result-settle-status" style="font-weight: 600;">Đấu giá thành công</td>
              </tr>
              <tr>
                <td>Nhà Đầu Tư Trúng Giá</td>
                <td id="result-winner-info">---</td>
              </tr>
              <tr>
                <td>Mức Giá Chốt Cuối Cùng</td>
                <td id="result-final-price" class="font-mono text-emerald" style="font-size: 1.15rem; font-weight: 800;">---</td>
              </tr>
              <tr>
                <td>Trạng Thái Ký Quỹ</td>
                <td id="result-escrow-status" style="font-size: 0.78rem; color: var(--text-secondary);">
                  Đã hoàn trả tự động 100% tiền cọc cho các thành viên không trúng giá.
                </td>
              </tr>
              <tr>
                <td>Thời Gian Xác Lập</td>
                <td id="result-timestamp" class="font-mono" style="font-size: 0.78rem; color: var(--text-muted);">---</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal__footer">
          <button type="button" class="btn btn--outline btn--sm" onclick="window.closeModal('modal-auction-result')">
            Đóng
          </button>
          <button type="button" class="btn btn--primary btn--sm" onclick="window.print()">
            <svg viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            <span>In Biên Bản (PDF)</span>
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         6. MODAL MỜI THAM GIA PHÒNG & MÃ QR THẬT (ROOM INVITE MODAL)
         ======================================================================= -->`;
}

export default renderAuctionResultModal;
