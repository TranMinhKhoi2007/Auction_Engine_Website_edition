/**
 * AUCTION ENGINE - AUTHENTICATION MODAL HANDLERS
 * Handles Login, Register, Forgot Password OTP flow, validation, and user switching.
 */

import { finishAuthentication, performLogout } from '../../core/auth-navigation.js';
import { showToast } from '../../core/utils.js';
import {
  attachNumericNormalizeInput,
  normalizeLeadingZerosNumeric,
  createAuthValidatorMap,
  setFieldError,
  validateFormFields,
  bindValidationListeners,
  clearContainerValidation,
  bindPasswordToggles
} from '../../utils/auth-validation.js';

const AUTH_FIELD_VALIDATORS = createAuthValidatorMap({
  loginEmailId: 'modal-login-email',
  loginPasswordId: 'modal-login-password',
  regFullnameId: 'modal-reg-fullname',
  regEmailId: 'modal-reg-email',
  regPasswordId: 'modal-reg-password',
  regBalanceId: 'modal-reg-balance'
});

function clearAuthValidationErrors() {
  clearContainerValidation(['#auth-login-form', '#auth-register-form']);
}

export function bindAuthModalEvents() {
  document.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      window.switchAuthTabTo(btn.getAttribute('data-tab'));
    });
  });

  bindPasswordToggles(document.getElementById('modal-auth') || document);
  attachNumericNormalizeInput(document.getElementById('modal-reg-balance'));
  bindValidationListeners(AUTH_FIELD_VALIDATORS);

  const loginForm = document.getElementById('auth-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateFormFields(['modal-login-email', 'modal-login-password'], AUTH_FIELD_VALIDATORS)) return;
      const email = document.getElementById('modal-login-email').value.trim();
      const pass = document.getElementById('modal-login-password').value.trim();
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;
      const res = store.login(email, pass);
      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Đăng nhập thành công', `Chào mừng ${res.user.fullName} (${res.user.paddleId})!`, 'success');
        }
        finishAuthentication();
      } else {
        setFieldError(document.getElementById('modal-login-password'), res?.message || 'Đăng nhập thất bại.');
      }
    });
  }

  const regForm = document.getElementById('auth-register-form');
  if (regForm) {
    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateFormFields(['modal-reg-fullname', 'modal-reg-email', 'modal-reg-password', 'modal-reg-balance'], AUTH_FIELD_VALIDATORS)) return;
      const name = document.getElementById('modal-reg-fullname').value.trim();
      const email = document.getElementById('modal-reg-email').value.trim();
      const pass = document.getElementById('modal-reg-password').value.trim();
      const balance = Number(normalizeLeadingZerosNumeric(document.getElementById('modal-reg-balance')?.value)) || 0;
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;
      const res = store.register(name, email, pass, balance);
      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Cấp thẻ thành công', `Chào mừng ${res.user.fullName}! Mã thẻ của bạn là: ${res.user.paddleId}`, 'success');
        }
        finishAuthentication();
      } else if (window.showToast) {
        window.showToast('Đăng ký không thành công', (res && res.message) || 'Vui lòng kiểm tra lại thông tin.', 'error');
      }
    });
  }

  const forgotForm1 = document.getElementById('auth-forgot-form-step1');
  if (forgotForm1) {
    forgotForm1.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = document.getElementById('modal-forgot-email').value.trim();
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;

      const res = store.requestPasswordReset
        ? store.requestPasswordReset(email)
        : { success: false, message: 'Tính năng khôi phục mật khẩu đang khởi động...' };

      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Mã OTP Bảo Mật Đã Phát Hành', res.message, 'success', 5000);
        }
        const s1 = document.getElementById('auth-forgot-step1');
        const s2 = document.getElementById('auth-forgot-step2');
        const maskedEl = document.getElementById('forgot-target-email-masked');
        if (maskedEl) maskedEl.textContent = res.maskedEmail || email;
        if (s1) s1.style.display = 'none';
        if (s2) s2.style.display = 'block';

        const otpInput = document.getElementById('modal-forgot-otp');
        if (otpInput && res.otp) {
          otpInput.placeholder = `Mã OTP: ${res.otp}`;
          otpInput.value = res.otp;
        }
      } else {
        showToast('Không Thể Cấp Mã', (res && res.message) || 'Email không hợp lệ.', 'error', 4000);
      }
    });
  }

  const forgotForm2 = document.getElementById('auth-forgot-form-step2');
  if (forgotForm2) {
    forgotForm2.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = document.getElementById('modal-forgot-email').value.trim();
      const otp = document.getElementById('modal-forgot-otp').value.trim();
      const newPass = document.getElementById('modal-forgot-newpass').value.trim();
      const confirmPass = document.getElementById('modal-forgot-confirmpass').value.trim();

      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;

      const res = store.verifyAndResetPassword
        ? store.verifyAndResetPassword(email, otp, newPass, confirmPass)
        : { success: false, message: 'Tính năng khôi phục mật khẩu đang khởi động...' };

      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Cấp Lại Mật Khẩu Thành Công', res.message, 'success', 4000);
        }
        window.switchAuthTabTo('login');
        const loginEmail = document.getElementById('modal-login-email');
        if (loginEmail) loginEmail.value = email;
        const loginPass = document.getElementById('modal-login-password');
        if (loginPass) {
          loginPass.value = newPass;
          loginPass.focus();
        }
      } else {
        showToast('Xác Thực Thất Bại', (res && res.message) || 'Mã OTP không đúng.', 'error', 4000);
      }
    });
  }
}

export function setupAuthHandlers() {
  window.switchAuthTabTo = function(tabName) {
    clearAuthValidationErrors();
    document.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.remove('tab-item--active'));
    const btn = document.getElementById(`auth-btn-tab-${tabName}`);
    if (btn) btn.classList.add('tab-item--active');

    const loginPanel = document.querySelector('#auth-view-guest #auth-panel-login');
    const regPanel = document.querySelector('#auth-view-guest #auth-panel-register');
    const forgotPanel = document.querySelector('#auth-view-guest #auth-panel-forgot');
    const tabGroup = document.querySelector('#auth-view-guest .tab-group');
    const modalTitle = document.getElementById('auth-modal-main-title');

    if (loginPanel) loginPanel.style.display = tabName === 'login' ? 'block' : 'none';
    if (regPanel) regPanel.style.display = tabName === 'register' ? 'block' : 'none';
    if (forgotPanel) forgotPanel.style.display = tabName === 'forgot' ? 'block' : 'none';

    if (tabName === 'forgot') {
      if (tabGroup) tabGroup.style.display = 'none';
      if (modalTitle) modalTitle.textContent = 'Đặt Lại Mật Khẩu (Mã OTP Trực Tiếp)';
      const s1 = document.getElementById('auth-forgot-step1');
      const s2 = document.getElementById('auth-forgot-step2');
      if (s1) s1.style.display = 'block';
      if (s2) s2.style.display = 'none';
      const emailInput = document.getElementById('modal-forgot-email');
      if (emailInput && !emailInput.value) emailInput.value = 'thang.pn@auctionengine.vn';
    } else {
      if (tabGroup) tabGroup.style.display = 'flex';
      if (modalTitle) modalTitle.textContent = 'Đăng Nhập / Đăng Ký Tài Khoản';
    }
  };

  window.openAuthModal = function(defaultTab) {
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    const user = store ? store.getCurrentUser() : null;

    const profileView = document.getElementById('auth-view-profile');
    const guestView = document.getElementById('auth-view-guest');
    const modalTitle = document.getElementById('auth-modal-main-title');

    if (user) {
      if (profileView) profileView.style.display = 'block';
      if (guestView) guestView.style.display = 'none';
      if (modalTitle) modalTitle.textContent = 'Thông tin tài khoản';

      const avatarInitial = (user.fullName || 'A').trim().charAt(0).toUpperCase();
      const avatarEl = document.getElementById('auth-prof-avatar-circle');
      if (avatarEl) {
        avatarEl.textContent = '';
        if (user.avatar) {
          const img = document.createElement('img');
          img.src = user.avatar;
          img.alt = user.fullName || 'Avatar';
          img.className = 'prof-modal__avatar-img';
          img.onerror = function () {
            avatarEl.textContent = avatarInitial;
          };
          avatarEl.appendChild(img);
        } else {
          avatarEl.textContent = avatarInitial;
        }
      }

      const nameEl = document.getElementById('auth-prof-name');
      if (nameEl) nameEl.textContent = user.fullName || 'Thành viên';

      const roleBadge = document.getElementById('auth-prof-role-badge');
      if (roleBadge) {
        const isSuperAdmin = user.role === 'superadmin' || (user.isAdmin === true && user.role === 'admin');
        const isAdminRole = user.isAdmin === true || user.role === 'admin' || user.role === 'superadmin';
        roleBadge.removeAttribute('style');
        if (isAdminRole) {
          roleBadge.textContent = isSuperAdmin ? 'SUPER ADMIN' : 'ADMIN';
          roleBadge.className = 'prof-modal__role-badge prof-modal__role-badge--admin';
        } else {
          roleBadge.textContent = user.tier ? String(user.tier).toUpperCase() : 'THÀNH VIÊN';
          roleBadge.className = 'prof-modal__role-badge';
        }
      }

      const paddleEl = document.getElementById('auth-prof-paddle');
      if (paddleEl) paddleEl.textContent = user.paddleId || '#PD----';

      const emailEl = document.getElementById('auth-prof-email');
      if (emailEl) {
        emailEl.textContent = user.email || '';
        emailEl.hidden = !user.email;
      }

      const availFormatted = store.formatCurrency(user.walletAvailable || 0);
      const escrowFormatted = store.formatCurrency(user.walletEscrow || 0);
      const primaryWalletEl = document.getElementById('auth-prof-wallet-primary');
      if (primaryWalletEl) primaryWalletEl.textContent = availFormatted;
      const walletEl = document.getElementById('auth-prof-wallet');
      if (walletEl) walletEl.textContent = availFormatted;
      const escrowEl = document.getElementById('auth-prof-escrow');
      if (escrowEl) escrowEl.textContent = escrowFormatted;
    } else {
      if (profileView) profileView.style.display = 'none';
      if (guestView) guestView.style.display = 'block';
      if (modalTitle) modalTitle.textContent = 'Đăng Nhập / Đăng Ký Tài Khoản';
      window.switchAuthTabTo(defaultTab || 'login');
    }

    window.openModal('modal-auth');
  };

  window.switchUser = function(userKey) {
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    if (store && store.quickLogin(userKey)) finishAuthentication();
  };

  window.logoutUser = performLogout;
}
