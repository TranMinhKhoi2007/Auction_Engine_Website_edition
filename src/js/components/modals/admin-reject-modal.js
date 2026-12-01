/**
 * AUCTION ENGINE - MODAL: MODAL-ADMIN-REJECT-REASON
 */

export function renderAdminRejectReasonModal() {
  return `<div class="modal" id="modal-admin-reject-reason" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-admin-reject-reason')"></div>
      <div class="modal__container" style="max-width: 480px;">
        <div class="modal__header" style="display: flex; justify-content: space-between; align-items: center;">
          <h3 class="modal__title" style="margin: 0; font-size: 1.05rem; color: #DC2626;">Từ Chối Phê Duyệt Phiên</h3>
          <button type="button" class="modal__close" onclick="window.closeModal('modal-admin-reject-reason')">&times;</button>
        </div>
        <div class="modal__body" style="padding: 20px 24px;">
          <p id="admin-reject-room-title" style="font-weight: 600; font-size: 0.88rem; color: var(--text-primary); margin: 0 0 12px 0;"></p>
          <label style="display: block; font-size: 0.78rem; font-weight: 700; color: var(--text-secondary); margin-bottom: 6px;">LÝ DO TỪ CHỐI THẨM ĐỊNH (BẮT BUỘC):</label>
          <textarea id="admin-reject-reason-text" class="form-control" rows="3" placeholder="Nhập lý do chi tiết..." style="width: 100%; padding: 10px; font-size: 0.85rem; border: 1px solid var(--border-color); border-radius: 6px;"></textarea>
        </div>
        <div class="modal__footer" style="padding: 14px 24px; display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-outline" onclick="window.closeModal('modal-admin-reject-reason')">Hủy</button>
          <button type="button" class="btn btn-primary" style="background: #DC2626; border-color: #DC2626;" onclick="window.submitAdminRejectReason()">Xác Nhận Từ Chối</button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         MODAL 11: CERTIFICATE OF SALE (SWISS FIDUCIARY PRINTABLE)
         ======================================================================= -->`;
}

export default renderAdminRejectReasonModal;
