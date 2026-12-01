/**
 * AUCTION ENGINE - MODAL: MODAL-WITHDRAW
 */

export function renderWithdrawModal() {
  return `<div class="modal" id="modal-withdraw" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-withdraw')"></div>
      <div class="modal__container" style="max-width: 480px;">
        <div class="modal__header">
          <div>
            <h3 class="modal__title">Rút ví thử nghiệm</h3>
          </div>
          <button class="modal__close" onclick="window.closeModal('modal-withdraw')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body">
          <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); padding: 16px 20px; border-radius: var(--radius-sm); margin-bottom: var(--space-4);">
            <div style="font-size: 0.68rem; text-transform: uppercase; color: var(--text-muted); font-weight: 700; letter-spacing: 0.05em;">Số dư khả dụng có thể rút</div>
            <div id="modal-withdraw-avail-val" class="font-mono" style="font-size: 1.75rem; font-weight: 700; color: #059669; margin-top: 2px;">
              0 ₫
            </div>
          </div>

          <div class="form-group" style="margin-bottom: var(--space-3);">
            <label class="form-label" for="withdraw-custom-input">Nhập số tiền muốn rút (VNĐ)</label>
            <input 
              type="number" min="1" step="1" inputmode="numeric" 
              id="withdraw-custom-input" 
              class="form-control font-mono" 
              placeholder="Ví dụ: 500000000" 
              style="font-size: 1.15rem; font-weight: 700;"
            />
            <div id="withdraw-preview-text" style="font-size: 0.75rem; color: #EF4444; margin-top: 6px; font-weight: 600; min-height: 18px;"></div>
          </div>

          <button type="button" id="btn-submit-withdraw-confirm" class="btn btn--primary btn--md" style="width: 100%; font-weight: 700; background: #DC2626; border-color: #DC2626; padding: 12px;">
            Xác nhận rút ví
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         5. MODAL BIÊN BẢN XÁC NHẬN KẾT QUẢ ĐẤU GIÁ (OFFICIAL AUCTION RESULT MODAL)
         ======================================================================= -->`;
}

export default renderWithdrawModal;
