/**
 * AUCTION ENGINE - MODAL: MODAL-ESCROW-DEPOSIT
 */

export function renderEscrowDepositModal() {
  return `<div class="modal" id="modal-escrow-deposit" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-escrow-deposit')"></div>
      <div class="modal__container" style="max-width: 480px;">
        <div class="modal__header">
          <div class="flex items-center gap-2">
            <svg style="width: 18px; height: 18px; color: var(--accent-bid);" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <h3 class="modal__title">Ký Quỹ Bảo Chứng (15%)</h3>
          </div>
          <button class="modal__close" onclick="window.closeModal('modal-escrow-deposit')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body">
          <p style="font-size: var(--font-size-xs); color: var(--text-secondary); line-height: 1.5; margin-bottom: var(--space-4);">
            Theo quy định đấu giá quốc tế, mỗi người tham gia cần tạm khóa <strong>15% giá trị khởi điểm</strong> để nhận Thẻ Đấu Giá hợp lệ. Khoản tiền này được bảo toàn và <strong>hoàn trả 100% về ví ngay lập tức</strong> nếu bạn không trúng phiên.
          </p>

          <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); border-radius: var(--radius-sm); padding: 14px 18px; margin-bottom: var(--space-4); display: flex; flex-direction: column; gap: 8px; font-size: 0.82rem;">
            <div class="flex justify-between">
              <span class="text-muted">Giá khởi điểm lô:</span>
              <strong id="deposit-modal-lot-price" class="font-mono">---</strong>
            </div>
            <div class="flex justify-between">
              <span class="text-muted">Tỷ lệ ký quỹ quy định:</span>
              <span>15%</span>
            </div>
            <div class="flex justify-between" style="border-top: 1px solid var(--border-hairline); padding-top: 8px;">
              <span style="font-weight: 600;">Số tiền tạm khóa:</span>
              <strong id="deposit-modal-amount-needed" class="font-mono text-emerald" style="font-size: 1.05rem;">---</strong>
            </div>
            <div class="flex justify-between" style="border-top: 1px dashed var(--border-hairline); padding-top: 6px;">
              <span class="text-muted">Số dư ví hiện tại:</span>
              <strong id="deposit-modal-user-balance" class="font-mono">---</strong>
            </div>
          </div>

          <button type="button" id="btn-confirm-submit-deposit" class="btn btn--bid btn--lg" style="width: 100%; font-weight: 600;">
            Xác Nhận Ký Quỹ & Mở Thẻ Đấu Giá
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         4. MODAL VÍ & NẠP TIỀN TÙY CHỌN (WALLET MODAL)
         ======================================================================= -->`;
}

export default renderEscrowDepositModal;
