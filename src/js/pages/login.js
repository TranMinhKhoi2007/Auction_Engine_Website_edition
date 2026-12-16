/**
 * AUCTION ENGINE - PAGE ENTRY: LOGIN
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/login.css';

import { finishAuthentication } from '../core/auth-navigation.js';
import { AureliaApp } from '../core/state.js';
import { showToast } from '../core/utils.js';
import { formatCurrency } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import {
  attachNumericNormalizeInput,
  normalizeLeadingZerosNumeric,
  createAuthValidatorMap,
  setFieldError,
  validateFormFields,
  bindValidationListeners,
  clearContainerValidation,
  bindPasswordToggles
} from '../utils/auth-validation.js';

// Initialize standard DOM shell if elements exist
function initPageShell() {
  try { if (typeof renderHeader === 'function') renderHeader(); } catch (e) { console.error('Header init:', e); }
  try { if (typeof renderFooter === 'function') renderFooter(); } catch (e) { console.error('Footer init:', e); }
  try { if (typeof renderModals === 'function') renderModals(); } catch (e) { console.error('Modals init:', e); }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPageShell);
} else {
  initPageShell();
}


// === Page Logic ===
(function() {
    })();

    const LOGIN_FIELD_VALIDATORS = createAuthValidatorMap({
      loginEmailId: 'login-email',
      loginPasswordId: 'login-password',
      regFullnameId: 'reg-fullname',
      regEmailId: 'reg-email',
      regPasswordId: 'reg-password',
      regBalanceId: 'reg-balance'
    });

    // 1. Quản lý chuyển đổi Tabs
    function switchAuthTab(tabName) {
      clearContainerValidation(['#form-login', '#form-register']);
      document.querySelectorAll('.auth-tab-trigger').forEach(btn => {
        btn.classList.remove('auth-tab-trigger--active');
      });
      document.querySelectorAll('.auth-panel').forEach(panel => {
        panel.classList.remove('auth-panel--active');
      });

      const btn = document.getElementById(`tab-btn-${tabName}`);
      const panel = document.querySelector(`.auth-panel[id="auth-panel-${tabName}"]`);
      if (btn) btn.classList.add('auth-tab-trigger--active');
      if (panel) panel.classList.add('auth-panel--active');

      if (tabName === 'forgot') {
        const s1 = document.getElementById('login-forgot-step1');
        const s2 = document.getElementById('login-forgot-step2');
        if (s1) s1.style.display = 'block';
        if (s2) s2.style.display = 'none';
      }
    }

    window.switchAuthTab = switchAuthTab;

    // 3. Hiển thị thông báo đăng xuất nếu URL có ?logout=true
    window.addEventListener('DOMContentLoaded', () => {
      const params = new URLSearchParams(window.location.search);
      const alertBox = document.getElementById('auth-alert-box');
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      const curr = store ? store.getCurrentUser() : null;
      const redirectParam = params.get('redirect') || '';
      
      if (redirectParam.includes('admin') && !curr) {
        alertBox.style.display = 'block';
        alertBox.style.background = 'rgba(16, 185, 129, 0.1)';
        alertBox.style.border = '1px solid rgba(16, 185, 129, 0.3)';
        alertBox.style.color = '#F59E0B';
        alertBox.innerHTML = `
          <strong>🛡️ Yêu cầu quyền Quản Trị Viên (Super Admin)</strong><br>
          Khu vực này dành riêng cho Ban Quản Trị. Quý khách vui lòng đăng nhập bằng tài khoản <strong>Phạm Ngọc Thắng</strong> hoặc bấm nút Đăng Nhập Mẫu bên dưới.
        `;
      } else if (redirectParam.includes('dashboard') && !curr) {
        alertBox.style.display = 'block';
        alertBox.style.background = 'rgba(59, 130, 246, 0.1)';
        alertBox.style.border = '1px solid rgba(59, 130, 246, 0.3)';
        alertBox.style.color = '#93C5FD';
        alertBox.innerHTML = `
          <strong>🔒 Yêu cầu Đăng Nhập / Đăng Ký</strong><br>
          Vui lòng đăng nhập hoặc tạo tài khoản mới để quản lý Hồ Sơ Cá Nhân, Số Dư Ví Ký Quỹ và Bộ Sưu Tập của bạn.
        `;
      } else if (params.get('logout') === 'true') {
        alertBox.style.display = 'block';
        alertBox.style.background = 'rgba(239, 68, 68, 0.1)';
        alertBox.style.border = '1px solid rgba(239, 68, 68, 0.3)';
        alertBox.style.color = '#FCA5A5';
        alertBox.innerHTML = `
          <strong> Đã đăng xuất an toàn!</strong><br>
          Bạn đã đăng xuất tài khoản. Vui lòng đăng nhập hoặc đăng ký tài khoản mới để tiếp tục.
        `;
      } else if (params.get('tab') === 'register') {
        switchAuthTab('register');
      } else if (params.get('tab') === 'forgot') {
        switchAuthTab('forgot');
      }
      if (curr && params.get('logout') !== 'true') finishAuthentication();
    });

    bindPasswordToggles(document);
    bindValidationListeners(LOGIN_FIELD_VALIDATORS);
    const regBalanceInput = document.getElementById('reg-balance');
    const regBalanceHint = document.getElementById('reg-balance-hint');
    attachNumericNormalizeInput(regBalanceInput, (normalized) => {
      if (regBalanceHint) {
        const val = Number(normalized);
        regBalanceHint.textContent = val > 0
          ? `Số dư khởi tạo: ${formatCurrency(val)}`
          : 'Tự do nhập số tiền muốn nạp ban đầu vào ví để trải nghiệm đặt cọc và đấu giá.';
      }
      if (regBalanceInput && regBalanceInput.classList.contains('is-invalid')) {
        validateFormFields(['reg-balance'], LOGIN_FIELD_VALIDATORS);
      }
    });

    // 4. Xử lý Form Đăng Nhập
    document.getElementById('form-login').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateFormFields(['login-email', 'login-password'], LOGIN_FIELD_VALIDATORS)) return;
      const email = document.getElementById('login-email').value.trim();
      const pass = document.getElementById('login-password').value.trim();

      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;
      const res = store.login(email, pass);
      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Đăng nhập thành công', `Chào mừng ${res.user.fullName} (${res.user.paddleId})!`, 'success');
        }
        finishAuthentication();
      } else {
        setFieldError(document.getElementById('login-password'), (res && res.message) || 'Thông tin tài khoản không chính xác.');
      }
    });

    // 5. Xử lý Form Đăng Ký
    document.getElementById('form-register').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateFormFields(['reg-fullname', 'reg-email', 'reg-password', 'reg-balance'], LOGIN_FIELD_VALIDATORS)) return;
      const name = document.getElementById('reg-fullname').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const pass = document.getElementById('reg-password').value.trim();

      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;
      const normalized = normalizeLeadingZerosNumeric(document.getElementById('reg-balance')?.value);
      const balance = Number(normalized) || 0;
      const res = store.register(name, email, pass, balance);
      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Cấp thẻ thành công', `Chào mừng ${res.user.fullName}! Mã thẻ: ${res.user.paddleId}`, 'success');
        }
        finishAuthentication();
      } else {
        showToast('Đăng ký thất bại', (res && res.message) || 'Không thể tạo tài khoản.', 'error');
      }
    });

    // 6. Xử lý Form Quên Mật Khẩu (Bước 1: Gửi OTP)
    const forgotForm1 = document.getElementById('form-forgot-step1');
    if (forgotForm1) {
      forgotForm1.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('forgot-login-email').value.trim();
        const store = window.AureliaApp || window.AuctionStore || window.dbService;
        if (!store) return;

        const res = store.requestPasswordReset 
          ? store.requestPasswordReset(email) 
          : { success: false, message: 'Tính năng đang khởi động...' };

        if (res && res.success) {
          if (window.showToast) {
            window.showToast('Đã Gửi Mã Xác Thực OTP', res.message, 'success', 5000);
          }
          const s1 = document.getElementById('login-forgot-step1');
          const s2 = document.getElementById('login-forgot-step2');
          const masked = document.getElementById('login-forgot-masked-email');
          if (masked) masked.textContent = res.maskedEmail || email;
          if (s1) s1.style.display = 'none';
          if (s2) s2.style.display = 'block';

          // Demo hint
          const otpInput = document.getElementById('forgot-login-otp');
          if (otpInput && res.otp) {
            otpInput.placeholder = `Mã OTP demo: ${res.otp}`;
            otpInput.value = res.otp;
          }
        } else {
          showToast('Không Thể Cấp Mã', (res && res.message) || 'Email không hợp lệ.', 'error');
        }
      });
    }

    // 7. Xử lý Form Quên Mật Khẩu (Bước 2: Xác Nhận OTP & Đổi Mật Khẩu)
    const forgotForm2 = document.getElementById('form-forgot-step2');
    if (forgotForm2) {
      forgotForm2.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('forgot-login-email').value.trim();
        const otp = document.getElementById('forgot-login-otp').value.trim();
        const newPass = document.getElementById('forgot-login-newpass').value.trim();
        const confirmPass = document.getElementById('forgot-login-confirmpass').value.trim();

        const store = window.AureliaApp || window.AuctionStore || window.dbService;
        if (!store) return;

        const res = store.verifyAndResetPassword 
          ? store.verifyAndResetPassword(email, otp, newPass, confirmPass) 
          : { success: false, message: 'Tính năng đang khởi động...' };

        if (res && res.success) {
          if (window.showToast) {
            window.showToast('Cấp Lại Mật Khẩu Thành Công', res.message, 'success', 4000);
          }
          // Chuyển lại tab login với email và mật khẩu mới điền sẵn
          switchAuthTab('login');
          const loginEmail = document.getElementById('login-email');
          if (loginEmail) loginEmail.value = email;
          const loginPass = document.getElementById('login-password');
          if (loginPass) {
            loginPass.value = newPass;
            loginPass.focus();
          }
        } else {
          showToast('Xác Thực Thất Bại', (res && res.message) || 'Mã OTP không đúng.', 'error');
        }
      });
    }