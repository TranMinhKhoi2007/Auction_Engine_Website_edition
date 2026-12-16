/**
 * AUCTION ENGINE - MODAL: WALLET-MODAL
 */

export function renderWalletModal() {
  return `<div class="modal" id="wallet-modal" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('wallet-modal')"></div>
      <div class="modal__container" style="max-width: 480px;">
        <div class="modal__header">
          <div class="flex items-center gap-2">
            <svg style="width: 18px; height: 18px; color: var(--text-primary);" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
            <h3 class="modal__title">Nạp ví thử nghiệm</h3>
          </div>
          <button class="modal__close" onclick="window.closeModal('wallet-modal')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body">
          <div style="background: var(--bg-canvas); border: 1px solid var(--border-hairline); padding: 16px 20px; border-radius: var(--radius-sm); margin-bottom: var(--space-4);">
            <div style="font-size: 0.68rem; text-transform: uppercase; color: var(--text-muted); font-weight: 700; letter-spacing: 0.05em;">Số dư khả dụng hiện tại</div>
            <div id="modal-wallet-curr-val" class="font-mono" style="font-size: 1.75rem; font-weight: 700; color: var(--text-primary); margin-top: 2px;">
              0 ₫
            </div>
            <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 6px;">
              Số dư đang tạm khóa trong các phiên: <span id="modal-wallet-escrow-val" class="font-mono text-emerald" style="font-weight: 600;">0 ₫</span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="wallet-custom-input">Số tiền nạp (VNĐ)</label>
            <input 
              type="text" inputmode="numeric" 
              id="wallet-custom-input" 
              class="form-control" 
              placeholder="Ví dụ: 2000000000" 
              style="font-family: var(--font-mono); font-size: 1.15rem; font-weight: 600;"
            />
            <div class="auth-field-error" id="error-wallet-custom-input" role="alert"></div>
            <div id="wallet-preview-text" style="font-size: 0.75rem; color: var(--accent-bid); margin-top: 6px; font-weight: 600; min-height: 18px;"></div>
          </div>

          <div style="margin-bottom: var(--space-4);">
            <div style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600; margin-bottom: 6px;">Mức gợi ý nhanh:</div>
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;">
              <button type="button" class="btn btn--secondary btn--sm topup-quick-btn" data-amt="500000000">+500 Tr</button>
              <button type="button" class="btn btn--secondary btn--sm topup-quick-btn" data-amt="1000000000">+1 Tỷ</button>
              <button type="button" class="btn btn--secondary btn--sm topup-quick-btn" data-amt="2000000000">+2 Tỷ</button>
              <button type="button" class="btn btn--secondary btn--sm topup-quick-btn" data-amt="5000000000">+5 Tỷ</button>
            </div>
          </div>

          <button type="button" id="btn-submit-wallet-topup" class="btn btn--primary btn--md" style="width: 100%; font-weight: 600;">
            Xác nhận nạp ví
          </button>
        </div>
      </div>
    </div>`;
}

export default renderWalletModal;
