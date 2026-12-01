/**
 * AUCTION ENGINE - MODAL: MODAL-PRINT-CERTIFICATE
 */

export function renderPrintCertificateModal() {
  return `<div class="modal" id="modal-print-certificate" aria-hidden="true" role="dialog">
      <div class="modal__backdrop" onclick="window.closeModal('modal-print-certificate')"></div>
      <div class="modal__container" style="max-width: 680px; max-height: 90vh; display: flex; flex-direction: column;">
        <div class="modal__header" style="display: flex; justify-content: space-between; align-items: center; padding: 16px 24px;">
          <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.12em; color: #059669; font-weight: 800;">
            OFFICIAL CERTIFICATE OF SALE &bull; GENEVA CONFIRMATION
          </div>
          <button type="button" class="modal__close" onclick="window.closeModal('modal-print-certificate')">&times;</button>
        </div>
        <div class="modal__body" id="modal-certificate-printable" style="padding: 24px; background: #FFFFFF; color: #0F172A; font-family: var(--font-sans); overflow-y: auto;">
          <div style="border: 2px solid #0F172A; padding: 24px; border-radius: 4px; position: relative;">
            <div style="text-align: center; border-bottom: 2px solid #0F172A; padding-bottom: 16px; margin-bottom: 20px;">
              <div style="font-family: var(--font-serif); font-size: 1.8rem; font-weight: 800; letter-spacing: 0.08em; margin-bottom: 2px;">AUCTIONENGINE FINE AUCTIONS</div>
              <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.25em; color: #475569;">GENÈVE &bull; MONACO &bull; PARIS &bull; ZÜRICH</div>
              <div style="margin-top: 10px; font-family: var(--font-serif); font-size: 1.15rem; font-style: italic; color: #059669; font-weight: 700;">Biên Bản & Chứng Thư Xác Nhận Trúng Đấu Giá</div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 0.82rem; margin-bottom: 18px;">
              <div>
                <div style="color: #64748B; font-size: 0.7rem; text-transform: uppercase; font-weight: 700;">VẬT PHẨM ĐẤU GIÁ (LOT):</div>
                <div id="cert-lot-title" style="font-weight: 700; font-size: 0.95rem; margin-top: 2px;">Patek Philippe Nautilus 5711/1R</div>
                <div id="cert-lot-specs" style="color: #475569; font-size: 0.75rem; margin-top: 2px;">Vàng hồng 18K Rose Gold &bull; Caliber 324 S C</div>
              </div>
              <div style="text-align: right;">
                <div style="color: #64748B; font-size: 0.7rem; text-transform: uppercase; font-weight: 700;">MÃ LOT & PIN ĐỊNH DANH:</div>
                <div id="cert-lot-pin" style="font-family: var(--font-mono); font-weight: 800; font-size: 1rem; color: #0F172A; margin-top: 2px;">LOT #101 &bull; PIN #839201</div>
                <div id="cert-timestamp" style="font-size: 0.75rem; color: #64748B; margin-top: 2px;"></div>
              </div>
            </div>

            <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 14px 18px; margin-bottom: 20px;">
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 8px;">
                <span style="color: #64748B;">Nhà Sưu Tầm Thắng Thầu:</span>
                <strong id="cert-winner-name" style="color: #0F172A;">Phạm Ngọc Thắng (#PD-6651)</strong>
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 8px;">
                <span style="color: #64748B;">Mã Thẻ / Định Danh Hợp Lệ:</span>
                <strong id="cert-winner-mssv" style="font-family: var(--font-mono); color: #0F172A;">#PD-6651 (Geneva KYC)</strong>
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 0.95rem; border-top: 1px dashed #CBD5E1; padding-top: 8px; margin-top: 8px;">
                <span style="font-weight: 700; color: #0F172A;">Giá Khớp Lệnh Gõ Búa:</span>
                <strong id="cert-hammer-price" style="font-family: var(--font-mono); font-weight: 800; color: #059669; font-size: 1.15rem;">2.500.000.000 ₫</strong>
              </div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 0.72rem; color: #64748B;">
              <div>
                <div>Bảo chứng Escrow: Quỹ Ký Quỹ Độc Lập Escrow</div>
                <div>Chữ ký số SHA-256 mã hóa lưu trữ vĩnh viễn trên sổ cái AUCTIONENGINE.</div>
              </div>
              <div style="text-align: center;">
                <div style="width: 80px; height: 80px; border: 2px dashed #94A3B8; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 4px auto; color: #059669; font-weight: 800; font-size: 0.65rem; text-transform: uppercase;">
                  GENEVA SEAL
                </div>
                <div>AUCTIONENGINE Authorized</div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal__footer" style="padding: 14px 24px; display: flex; justify-content: space-between; background: var(--bg-subtle);">
          <button type="button" class="btn btn-outline" onclick="window.closeModal('modal-print-certificate')">Đóng</button>
          <button type="button" class="btn btn-primary" onclick="window.print()" style="display: inline-flex; align-items: center; gap: 6px;">
            <svg viewBox="0 0 24 24" style="width: 15px; height: 15px;"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
            <span>In Chứng Thư (Print / PDF)</span>
          </button>
        </div>
      </div>
    </div>`;
}

export default renderPrintCertificateModal;
