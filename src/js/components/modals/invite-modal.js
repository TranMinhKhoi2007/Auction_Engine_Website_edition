export function renderRoomInviteModal() {
  return `<div class="modal" id="modal-room-invite" aria-hidden="true" role="dialog" aria-labelledby="invite-title">
    <div class="modal__backdrop" onclick="window.closeModal('modal-room-invite')"></div>
    <div class="modal__container" style="max-width: 460px;">
      <div class="modal__header">
        <h3 class="modal__title" id="invite-title">Mời vào phòng đấu giá</h3>
        <button type="button" class="modal__close" onclick="window.closeModal('modal-room-invite')" aria-label="Đóng">&times;</button>
      </div>
      <div class="modal__body">
        <div class="invite-room-code">
          <span>Mã PIN phòng</span>
          <strong class="font-mono" id="invite-room-pin-display"></strong>
        </div>
        <div class="form-group">
          <label class="form-label" for="invite-url-input">Liên kết tham gia</label>
          <input type="url" id="invite-url-input" class="form-control" readonly />
        </div>
        <p class="invite-room-note" id="invite-network-note"></p>
        <button type="button" id="btn-copy-invite-url" class="btn btn--primary btn--md">Sao chép liên kết</button>
        <p class="invite-room-note" id="invite-copy-status" role="status"></p>
        <details class="invite-qr" id="invite-qr">
          <summary>Hiện mã QR</summary>
          <img alt="Mã QR tham gia phòng" width="200" height="200" />
        </details>
      </div>
    </div>
  </div>`;
}

export default renderRoomInviteModal;
