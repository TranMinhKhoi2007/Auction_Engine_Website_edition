/**
 * AUCTION ENGINE - AUTHENTICATION MODAL HANDLERS
 * Handles Login, Register, Forgot Password OTP flow, validation, and user switching.
 */

import { finishAuthentication } from '../../core/auth-navigation.js';

const EYE_ICON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const EYE_OFF_ICON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const AUTH_FIELD_VALIDATORS = {
  'modal-login-email': (val) => (val.trim() ? '' : 'Vui lòng nhập email, mã thẻ hoặc tên đăng nhập.'),
  'modal-login-password': (val) => (!val ? 'Vui lòng nhập mật khẩu.' : ''),
  'modal-reg-fullname': (val) => {
    if (!val) return 'Vui lòng nhập họ và tên.';
    if (val.length < 2) return 'Họ và tên phải có ít nhất 2 ký tự.';
    return '';
  },
  'modal-reg-email': (val) => {
    if (!val) return 'Vui lòng nhập địa chỉ email.';
    if (!EMAIL_REGEX.test(val)) return 'Địa chỉ email không hợp lệ (vd: tuananh@example.com).';
    return '';
  },
  'modal-reg-password': (val) => {
    if (!val) return 'Vui lòng nhập mật khẩu.';
    if (val.length < 6) return 'Mật khẩu phải có tối thiểu 6 ký tự.';
    return '';
  },
  'modal-reg-balance': (val) => {
    if (!val) return 'Vui lòng nhập hạn mức ví khởi tạo.';
    const num = Number(val);
    if (Number.isNaN(num) || num <= 0) return 'Hạn mức ví khởi tạo phải là số lớn hơn 0.';
    return '';
  }
};

function setAuthFieldError(inputEl, message) {
  if (!inputEl) return;
  const errorEl = document.getElementById(`error-${inputEl.id}`);
  if (message) {
    inputEl.classList.add('is-invalid');
    inputEl.setAttribute('aria-invalid', 'true');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('is-visible');
    }
  } else {
    inputEl.classList.remove('is-invalid');
    inputEl.removeAttribute('aria-invalid');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.remove('is-visible');
    }
  }
}

function validateAuthField(inputEl) {
  if (!inputEl) return true;
  const validator = AUTH_FIELD_VALIDATORS[inputEl.id];
  if (!validator) return true;
  const errorMsg = validator(inputEl.value.trim());
  setAuthFieldError(inputEl, errorMsg);
  return !errorMsg;
}

function validateAuthForm(fieldIds) {
  let firstInvalid = null;
  fieldIds.forEach((id) => {
    const el = document.getElementById(id);
    if (!validateAuthField(el) && !firstInvalid) firstInvalid = el;
  });
  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }
  return true;
}

function setPasswordVisibility(btn, inputEl, visible) {
  if (!btn || !inputEl) return;
  inputEl.type = visible ? 'text' : 'password';
  btn.innerHTML = visible ? EYE_OFF_ICON_SVG : EYE_ICON_SVG;
  const label = visible ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu';
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
  btn.setAttribute('title', label);
}

function clearAuthValidationErrors() {
  document.querySelectorAll('#auth-login-form .form-control, #auth-register-form .form-control').forEach(el => {
    el.classList.remove('is-invalid');
    el.removeAttribute('aria-invalid');
  });
  document.querySelectorAll('#auth-login-form .auth-field-error, #auth-register-form .auth-field-error').forEach(el => {
    el.textContent = '';
    el.classList.remove('is-visible');
  });
}

export function bindAuthModalEvents() {
  document.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      window.switchAuthTabTo(btn.getAttribute('data-tab'));
    });
  });

  document.querySelectorAll('.password-toggle-btn').forEach(btn => {
    if (btn.dataset.toggleBound === 'true') return;
    btn.dataset.toggleBound = 'true';
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-target');
      const inputEl = targetId ? document.getElementById(targetId) : null;
      if (inputEl) setPasswordVisibility(btn, inputEl, inputEl.type === 'password');
    });
  });

  Object.keys(AUTH_FIELD_VALIDATORS).forEach((fieldId) => {
    const inputEl = document.getElementById(fieldId);
    if (!inputEl) return;
    inputEl.addEventListener('blur', () => validateAuthField(inputEl));
    inputEl.addEventListener('input', () => {
      if (inputEl.classList.contains('is-invalid')) validateAuthField(inputEl);
    });
  });

  const loginForm = document.getElementById('auth-login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateAuthForm(['modal-login-email', 'modal-login-password'])) return;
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
        setAuthFieldError(document.getElementById('modal-login-password'), res?.message || 'Đăng nhập thất bại.');
      }
    });
  }

  const regForm = document.getElementById('auth-register-form');
  if (regForm) {
    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateAuthForm(['modal-reg-fullname', 'modal-reg-email', 'modal-reg-password', 'modal-reg-balance'])) return;
      const name = document.getElementById('modal-reg-fullname').value.trim();
      const email = document.getElementById('modal-reg-email').value.trim();
      const pass = document.getElementById('modal-reg-password').value.trim();
      const balance = Number(document.getElementById('modal-reg-balance')?.value) || 5000000000;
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
      } else if (window.showToast) {
        window.showToast('Không Thể Cấp Mã', (res && res.message) || 'Email không hợp lệ.', 'error', 4000);
      } else {
        alert((res && res.message) || 'Email không hợp lệ.');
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
      } else if (window.showToast) {
        window.showToast('Xác Thực Thất Bại', (res && res.message) || 'Mã OTP không đúng.', 'error', 4000);
      } else {
        alert((res && res.message) || 'Xác thực thất bại.');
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
      if (modalTitle) modalTitle.textContent = 'Hồ Sơ & Thẻ Đấu Giá';

      const avatarInitial = (user.fullName || 'A').trim().charAt(0).toUpperCase();
      const avatarEl = document.getElementById('auth-prof-avatar-circle');
      if (avatarEl) {
        if (user.avatar) {
          avatarEl.innerHTML = `<img src="${user.avatar}" alt="${user.fullName}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;" onerror="this.onerror=null; this.parentElement.textContent='${avatarInitial}';" />`;
        } else {
          avatarEl.textContent = avatarInitial;
        }
      }

      document.getElementById('auth-prof-name').textContent = user.fullName;
      const roleBadge = document.getElementById('auth-prof-role-badge');
      if (roleBadge) {
        if (user.role === 'admin' || user.isAdmin) {
          roleBadge.textContent = 'QUẢN TRỊ VIÊN HỆ THỐNG (SUPER ADMIN)';
          roleBadge.className = 'badge badge--live';
          roleBadge.style.background = '#059669';
          roleBadge.style.color = '#FFFFFF';
        } else {
          roleBadge.textContent = user.role || 'VIP MEMBER';
          roleBadge.className = 'badge badge--live';
        }
      }
      document.getElementById('auth-prof-paddle').textContent = user.paddleId || '#PD----';
      document.getElementById('auth-prof-email').textContent = user.email || '';
      document.getElementById('auth-prof-wallet').textContent = store.formatCurrency(user.walletAvailable || 0);
      document.getElementById('auth-prof-escrow').textContent = store.formatCurrency(user.walletEscrow || 0);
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

  window.logoutUser = function() {
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    if (store && typeof store.logout === 'function') {
      store.logout();
    } else {
      localStorage.setItem('AURELIA_LOGGED_OUT', 'true');
      localStorage.setItem('AE_AUTH_LOGGED_OUT', 'true');
      localStorage.removeItem('ae_active_session_user');
      localStorage.removeItem('AURELIA_CURRENT_USER_V4');
      localStorage.removeItem('AE_V3_CURRENT_USER');
    }
    if (window.showToast) {
      window.showToast('Đã Đăng Xuất', 'Quý khách đã đăng xuất tài khoản an toàn.', 'info');
    }
    if (typeof window.closeModal === 'function') window.closeModal('modal-auth');
    if (typeof window.renderHeader === 'function') window.renderHeader();
    setTimeout(() => {
      window.location.href = 'welcome.html';
    }, 350);
  };
}
