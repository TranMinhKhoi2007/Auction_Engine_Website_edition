/**
 * AUCTION ENGINE - MODAL: MODAL-ESCROW-DEPOSIT
 */

export function renderEscrowDepositModal() {
  return `<div class="modal" id="modal-escrow-deposit" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-escrow-deposit')"></div>
      <div class="modal__container escrow-modal__container">
        <div class="modal__header">
          <div class="escrow-modal__head-title">
            <svg class="escrow-modal__shield" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <h3 class="modal__title">Ký Quỹ Bảo Chứng (15%)</h3>
          </div>
          <button class="modal__close" onclick="window.closeModal('modal-escrow-deposit')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body">
          <p class="escrow-modal__desc">
            Theo quy định đấu giá quốc tế, mỗi người tham gia cần tạm khóa <strong>15% giá trị khởi điểm</strong> để nhận Thẻ Đấu Giá hợp lệ. Khoản tiền này được bảo toàn và <strong>hoàn trả 100% về ví ngay lập tức</strong> nếu bạn không trúng phiên.
          </p>

          <div class="escrow-modal__summary">
            <div class="escrow-modal__row">
              <span class="escrow-modal__label">Giá khởi điểm lô</span>
              <strong id="deposit-modal-lot-price" class="escrow-modal__val">---</strong>
            </div>
            <div class="escrow-modal__row">
              <span class="escrow-modal__label">Tỷ lệ ký quỹ quy định</span>
              <span class="escrow-modal__val">15%</span>
            </div>
            <div class="escrow-modal__row escrow-modal__row--divider">
              <span class="escrow-modal__label escrow-modal__label--strong">Số tiền tạm khóa</span>
              <strong id="deposit-modal-amount-needed" class="escrow-modal__val escrow-modal__val--lock">---</strong>
            </div>
            <div class="escrow-modal__row escrow-modal__row--dashed">
              <span class="escrow-modal__label">Số dư ví hiện tại</span>
              <strong id="deposit-modal-user-balance" class="escrow-modal__val">---</strong>
            </div>
            <div class="escrow-modal__row">
              <span class="escrow-modal__label">Số dư khả dụng còn lại</span>
              <strong id="deposit-modal-remaining-balance" class="escrow-modal__val escrow-modal__val--remaining">---</strong>
            </div>
          </div>

          <button type="button" id="btn-confirm-submit-deposit" class="btn btn-primary btn--lg escrow-modal__cta">
            Xác Nhận Ký Quỹ &amp; Mở Thẻ Đấu Giá
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         4. MODAL VÍ & NẠP TIỀN TÙY CHỌN (WALLET MODAL)
         ======================================================================= -->`;
}

export default renderEscrowDepositModal;
