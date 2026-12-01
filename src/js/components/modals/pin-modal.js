/**
 * AUCTION ENGINE - MODAL: MODAL-ENTER-PIN
 */

export function renderEnterPinModal() {
  return `<div class="modal" id="modal-enter-pin" aria-hidden="true" role="dialog" aria-labelledby="pin-modal-title">
      <div class="modal__backdrop" onclick="window.closeModal('modal-enter-pin')"></div>
      <div class="modal__container pin-modal__container">
        <div class="modal__header pin-modal__header">
          <div class="pin-modal__title-wrap">
            <svg class="pin-modal__icon" viewBox="0 0 24 24"><path d="M21 2l-2 2m-1.5 1.5L16 7l-1.5-1.5L13 7l1.5 1.5L13 10l-1.5-1.5L10 10l1.5 1.5-3.5 3.5a5 5 0 11-7-7l3.5-3.5L6 6l1.5-1.5L6 3l1.5-1.5L9 3l1.5-1.5L12 3l1.5 1.5L15 3l1.5 1.5z"></path></svg>
            <h3 class="modal__title" id="pin-modal-title">Tham Gia Phiên Bằng Mã PIN</h3>
          </div>
          <button type="button" class="modal__close pin-modal__close" onclick="window.closeModal('modal-enter-pin')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body pin-modal__body">
          <p class="pin-modal__desc">
            Mỗi phiên đấu giá tại sàn AUCTIONENGINE được định danh bằng một <strong>Mã PIN 6 chữ số</strong>. Vui lòng nhập mã để vào thẳng phòng đấu giá:
          </p>

          <div class="form-group" style="margin-bottom: var(--space-4);">
            <div class="pin-modal__input-wrap">
              <input 
                type="text" 
                inputmode="numeric"
                id="modal-pin-input-field" 
                class="pin-modal__input"
                maxlength="6" 
                placeholder="Ví dụ: 839201" 
              />
            </div>
          </div>

          <div style="text-align: left;">
            <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-bottom: 8px;">
              Các phiên nổi bật đang mở:
            </div>
            <div id="modal-pin-quick-rooms-list" class="pin-modal__quick-list">
              <!-- Rendered via JS -->
            </div>
          </div>
        </div>
        <div class="modal__footer pin-modal__footer">
          <button type="button" class="btn btn--outline btn--sm" onclick="window.closeModal('modal-enter-pin')">Hủy</button>
          <button type="button" id="btn-modal-execute-pin" class="btn btn--primary btn--md" style="font-weight: 600;">
            <span>Vào Phòng Đấu Giá</span>
            <svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         2. MODAL TÀI KHOẢN & ĐĂNG NHẬP / ĐĂNG KÝ (AUTH MODAL)
         ======================================================================= -->`;
}

export default renderEnterPinModal;
