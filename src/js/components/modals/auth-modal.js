/**
 * AUCTION ENGINE - MODAL: MODAL-AUTH
 */

export function renderAuthModal() {
  return `<div class="modal" id="modal-auth" aria-hidden="true" role="dialog" aria-labelledby="auth-modal-main-title">
      <div class="modal__backdrop" onclick="window.closeModal('modal-auth')"></div>
      <div class="modal__container prof-modal__container">
        <div class="modal__header prof-modal__header">
          <h3 class="modal__title prof-modal__title" id="auth-modal-main-title">Thông tin tài khoản</h3>
          <button type="button" class="modal__close" onclick="window.closeModal('modal-auth')" aria-label="Đóng">&times;</button>
        </div>
        <div class="modal__body prof-modal__body">
          
          <!-- KHỐI 1: HIỂN THỊ KHI ĐÃ ĐĂNG NHẬP (ACCOUNT OVERVIEW) -->
          <div id="auth-view-profile" class="prof-modal" style="display: none;">
            <!-- Identity Header -->
            <div class="prof-modal__identity">
              <div id="auth-prof-avatar-circle" class="prof-modal__avatar" aria-hidden="true">A</div>
              <div class="prof-modal__identity-body">
                <div id="auth-prof-name" class="prof-modal__name">---</div>
                <div class="prof-modal__meta-row">
                  <span id="auth-prof-role-badge" class="prof-modal__role-badge">THÀNH VIÊN</span>
                  <span class="prof-modal__meta-dot" aria-hidden="true">&middot;</span>
                  <span id="auth-prof-paddle" class="prof-modal__paddle font-mono">#PD----</span>
                </div>
                <div id="auth-prof-email" class="prof-modal__email">---</div>
              </div>
            </div>

            <!-- Wallet Summary -->
            <div class="prof-modal__wallet-card">
              <div class="prof-modal__wallet-hero">
                <div class="prof-modal__wallet-eyebrow">Số dư khả dụng</div>
                <div id="auth-prof-wallet-primary" class="prof-modal__wallet-primary font-mono">0 ₫</div>
              </div>
              <div class="prof-modal__wallet-divider" aria-hidden="true"></div>
              <dl class="prof-modal__wallet-rows">
                <div class="prof-modal__wallet-row">
                  <dt class="prof-modal__wallet-key">Ví khả dụng</dt>
                  <dd id="auth-prof-wallet" class="prof-modal__wallet-val font-mono">0 ₫</dd>
                </div>
                <div class="prof-modal__wallet-row">
                  <dt class="prof-modal__wallet-key">
                    <span>Đang ký quỹ</span>
                    <span class="prof-modal__escrow-tip" title="Số tiền tạm khóa 15% cho các phiên đấu giá bạn đang tham gia; tự động hoàn trả 100% nếu không trúng thầu." aria-label="Giải thích đang ký quỹ">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                    </span>
                  </dt>
                  <dd id="auth-prof-escrow" class="prof-modal__wallet-val prof-modal__wallet-val--muted font-mono">0 ₫</dd>
                </div>
              </dl>
            </div>

            <!-- Account Actions -->
            <div class="prof-modal__actions">
              <a href="dashboard.html?tab=wallet" class="btn btn-primary prof-modal__btn-primary" onclick="window.closeModal('modal-auth')">
                <span>Quản lý ví &amp; ký quỹ</span>
              </a>
              <button type="button" class="btn btn-outline prof-modal__btn-secondary" onclick="window.closeModal('modal-auth'); window.openWalletModal();">
                <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                <span>Nạp tiền vào ví</span>
              </button>
              <div class="prof-modal__footer-util">
                <button type="button" class="prof-modal__logout-link" onclick="window.logoutUser()">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          </div>

          <!-- KHỐI 2: HIỂN THỊ KHI CHƯA ĐĂNG NHẬP (LOGIN / REGISTER TABS) -->
          <div id="auth-view-guest">
            <div class="tab-group" style="margin-bottom: var(--space-4);">
              <button type="button" class="tab-item tab-item--active auth-tab-btn" data-tab="login" id="auth-btn-tab-login">
                Đăng Nhập
              </button>
              <button type="button" class="tab-item auth-tab-btn" data-tab="register" id="auth-btn-tab-register">
                Đăng Ký Mới
              </button>
            </div>

            <!-- Tab 1: Đăng Nhập Form -->
            <div id="auth-panel-login">
              <form id="auth-login-form" novalidate>
                <div class="form-group">
                  <label class="form-label" for="modal-login-email">Email, mã thẻ hoặc tên đăng nhập</label>
                  <input type="text" id="modal-login-email" autocomplete="username" class="form-control" placeholder="thang.pn@auctionengine.vn hoặc #PD-6651" />
                  <div class="auth-field-error" id="error-modal-login-email" role="alert"></div>
                </div>
                <div class="form-group">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <label class="form-label" for="modal-login-password" style="margin-bottom: 0;">Mật khẩu</label>
                    <a href="javascript:void(0)" onclick="window.switchAuthTabTo('forgot')" style="font-size: 0.75rem; color: #059669; font-weight: 600; text-decoration: none;">Quên mật khẩu?</a>
                  </div>
                  <div class="password-input-wrap">
                    <input type="password" id="modal-login-password" class="form-control" placeholder="••••••••" />
                    <button type="button" class="password-toggle-btn" data-toggle-target="modal-login-password" aria-label="Hiển thị mật khẩu" aria-pressed="false" title="Hiển thị mật khẩu">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                    </button>
                  </div>
                  <div class="auth-field-error" id="error-modal-login-password" role="alert"></div>
                </div>
                <button type="submit" class="btn btn--primary btn--md" style="width: 100%; margin-top: var(--space-2); font-weight: 600;">
                  Đăng Nhập Vào Hệ Thống
                </button>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-align: center; margin-top: 12px;">
                  Chưa có tài khoản đấu giá? 
                  <a href="javascript:void(0)" onclick="window.switchAuthTabTo('register')" style="color: var(--text-primary); font-weight: 600; text-decoration: underline;">Đăng ký ngay tại đây</a>
                </div>
              </form>
            </div>

            <!-- Tab 2: Đăng Ký Form -->
            <div id="auth-panel-register" style="display: none;">
              <form id="auth-register-form" novalidate>
                <div class="form-group">
                  <label class="form-label" for="modal-reg-fullname">Họ và Tên</label>
                  <input type="text" id="modal-reg-fullname" class="form-control" placeholder="Ví dụ: Hoàng Tuấn Anh" />
                  <div class="auth-field-error" id="error-modal-reg-fullname" role="alert"></div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="modal-reg-email">Email</label>
                  <input type="email" id="modal-reg-email" class="form-control" placeholder="tuananh@example.com" />
                  <div class="auth-field-error" id="error-modal-reg-email" role="alert"></div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="modal-reg-password">Mật khẩu</label>
                  <div class="password-input-wrap">
                    <input type="password" id="modal-reg-password" class="form-control" placeholder="Tối thiểu 6 ký tự" />
                    <button type="button" class="password-toggle-btn" data-toggle-target="modal-reg-password" aria-label="Hiển thị mật khẩu" aria-pressed="false" title="Hiển thị mật khẩu">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                    </button>
                  </div>
                  <div class="auth-field-error" id="error-modal-reg-password" role="alert"></div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="modal-reg-balance">Hạn mức ví khởi tạo (VNĐ)</label>
                  <input type="text" inputmode="numeric" id="modal-reg-balance" class="form-control font-mono" value="5000000000" placeholder="Ví dụ: 5000000000" />
                  <div class="auth-field-error" id="error-modal-reg-balance" role="alert"></div>
                  <div style="font-size: 0.72rem; color: var(--accent-bid); margin-top: 4px;">
                    Mặc định cấp 5.000.000.000 ₫ để tài khoản sẵn sàng đặt cọc ký quỹ và trả giá ngay.
                  </div>
                </div>
                <button type="submit" class="btn btn--primary btn--md" style="width: 100%; margin-top: var(--space-2); font-weight: 600;">
                  Hoàn Tất Đăng Ký Tài Khoản
                </button>
                <div style="font-size: 0.75rem; color: var(--text-muted); text-align: center; margin-top: 12px;">
                  Đã có tài khoản? 
                  <a href="javascript:void(0)" onclick="window.switchAuthTabTo('login')" style="color: var(--text-primary); font-weight: 600; text-decoration: underline;">Đăng nhập</a>
                </div>
              </form>
            </div>

            <!-- Tab 3: Khôi Phục / Quên Mật Khẩu (Bảo Mật OTP) -->
            <div id="auth-panel-forgot" style="display: none;">
              <!-- BƯỚC 1: NHẬP EMAIL XÁC THỰC -->
              <div id="auth-forgot-step1">
                <div style="background: rgba(5,150,105,0.08); border: 1px solid rgba(5,150,105,0.3); border-radius: 6px; padding: 12px 14px; margin-bottom: 14px; font-size: 0.8rem; color: var(--text-primary); line-height: 1.5;">
                  <strong style="color: #059669;">💡 Chế độ Demo Trực Tiếp:</strong> Hệ thống tự động cấp mã OTP 6 số <strong>ngay trên màn hình</strong> và tự động điền sẵn (bạn <strong>KHÔNG CẦN</strong> mở Gmail thật để lấy mã).
                </div>
                <form id="auth-forgot-form-step1">
                  <div class="form-group">
                    <label class="form-label" for="modal-forgot-email">Tài khoản Email cần đặt lại mật khẩu</label>
                    <input type="email" id="modal-forgot-email" class="form-control" value="thang.pn@auctionengine.vn" placeholder="thang.pn@auctionengine.vn" required />
                  </div>
                  <button type="submit" class="btn btn--primary btn--md" id="btn-forgot-send-otp" style="width: 100%; margin-top: var(--space-2); font-weight: 700; padding: 11px;">
                    ⚡ LẤY MÃ OTP & ĐẶT MẬT KHẨU MỚI (TRỰC TIẾP)
                  </button>
                </form>
              </div>

              <!-- BƯỚC 2: NHẬP OTP & ĐẶT MẬT KHẨU MỚI -->
              <div id="auth-forgot-step2" style="display: none;">
                <div style="background: rgba(5,150,105,0.08); border: 1px solid #059669; border-radius: 6px; padding: 10px 12px; margin-bottom: 14px; font-size: 0.78rem; color: var(--text-primary); line-height: 1.5;">
                  <div>Đã phát hành mã OTP tới hòm thư: <strong id="forgot-target-email-masked" class="font-mono text-emerald">...</strong></div>
                  <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 3px;">(Mã xác thực có hiệu lực trong 5 phút. Vui lòng kiểm tra chuông thông báo hoặc hòm thư)</div>
                </div>
                <form id="auth-forgot-form-step2">
                  <div class="form-group">
                    <label class="form-label" for="modal-forgot-otp">Mã xác thực OTP (6 chữ số)</label>
                    <input type="text" id="modal-forgot-otp" class="form-control font-mono" maxlength="6" placeholder="Nhập 6 số OTP" required style="letter-spacing: 5px; font-size: 1.15rem; text-align: center;" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="modal-forgot-newpass">Mật khẩu mới</label>
                    <div class="password-input-wrap">
                      <input type="password" id="modal-forgot-newpass" class="form-control" placeholder="Tối thiểu 6 ký tự" required />
                      <button type="button" class="password-toggle-btn" data-toggle-target="modal-forgot-newpass" aria-label="Hiển thị mật khẩu" aria-pressed="false" title="Hiển thị mật khẩu">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                      </button>
                    </div>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="modal-forgot-confirmpass">Xác nhận mật khẩu mới</label>
                    <div class="password-input-wrap">
                      <input type="password" id="modal-forgot-confirmpass" class="form-control" placeholder="Nhập lại mật khẩu mới..." required />
                      <button type="button" class="password-toggle-btn" data-toggle-target="modal-forgot-confirmpass" aria-label="Hiển thị mật khẩu" aria-pressed="false" title="Hiển thị mật khẩu">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                      </button>
                    </div>
                  </div>
                  <button type="submit" class="btn btn--primary btn--md" id="btn-forgot-confirm-pass" style="width: 100%; margin-top: var(--space-2); font-weight: 600;">
                    Xác Nhận & Cập Nhật Mật Khẩu
                  </button>
                </form>
              </div>

              <div style="font-size: 0.75rem; color: var(--text-muted); text-align: center; margin-top: 14px; border-top: 1px solid var(--border-color); padding-top: 10px;">
                <a href="javascript:void(0)" onclick="window.switchAuthTabTo('login')" style="color: var(--text-primary); font-weight: 600; text-decoration: underline;">&larr; Quay lại Đăng Nhập</a>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>

    <!-- =======================================================================
         3. MODAL KÝ QUỸ ĐẶT CỌC 15% (ESCROW DEPOSIT MODAL)
         ======================================================================= -->`;
}

export default renderAuthModal;
