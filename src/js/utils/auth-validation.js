/**
 * AUCTION ENGINE - SHARED AUTH & NUMERIC VALIDATION HELPERS
 * Single source of truth for Welcome Auth Modal, Switch-Account Login Page, and Wallet Top-up.
 */

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const EYE_ICON_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

export const EYE_OFF_ICON_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

/**
 * Strips non-digit characters and collapses redundant leading zeros while keeping "0" and "".
 * Example: "0000000003999000" -> "3999000", "0000" -> "0", "" -> "".
 */
export function normalizeLeadingZerosNumeric(rawValue) {
  const rawDigits = String(rawValue ?? '').replace(/[^0-9]/g, '');
  const normalized = rawDigits.replace(/^0+(?=\d)/, '');
  return normalized;
}

/**
 * Attaches leading-zero numeric normalization on input, change, and blur events.
 */
export function attachNumericNormalizeInput(inputEl, onNormalized) {
  if (!inputEl) return;
  const sync = () => {
    const normalized = normalizeLeadingZerosNumeric(inputEl.value);
    if (inputEl.value !== normalized) {
      inputEl.value = normalized;
    }
    if (typeof onNormalized === 'function') {
      onNormalized(normalized);
    }
  };
  sync();
  inputEl.addEventListener('input', sync);
  inputEl.addEventListener('change', sync);
  inputEl.addEventListener('blur', sync);
}

export function validatePositiveAmount(rawValue, label = 'Số tiền') {
  const normalized = normalizeLeadingZerosNumeric(rawValue);
  if (!normalized) return `Vui lòng nhập ${label.toLowerCase()}.`;
  const num = Number(normalized);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return `${label} phải là số nguyên lớn hơn 0.`;
  }
  return '';
}

export function createAuthValidatorMap({
  loginEmailId,
  loginPasswordId,
  regFullnameId,
  regEmailId,
  regPasswordId,
  regBalanceId
}) {
  return {
    [loginEmailId]: (val) => (val.trim() ? '' : 'Vui lòng nhập email, mã thẻ hoặc tên đăng nhập.'),
    [loginPasswordId]: (val) => (!val ? 'Vui lòng nhập mật khẩu.' : ''),
    [regFullnameId]: (val) => {
      if (!val) return 'Vui lòng nhập họ và tên.';
      if (val.length < 2) return 'Họ và tên phải có ít nhất 2 ký tự.';
      return '';
    },
    [regEmailId]: (val) => {
      if (!val) return 'Vui lòng nhập địa chỉ email.';
      if (!EMAIL_REGEX.test(val)) return 'Địa chỉ email không hợp lệ (vd: tuananh@example.com).';
      return '';
    },
    [regPasswordId]: (val) => {
      if (!val) return 'Vui lòng nhập mật khẩu.';
      if (val.length < 6) return 'Mật khẩu phải có tối thiểu 6 ký tự.';
      return '';
    },
    [regBalanceId]: (val) => validatePositiveAmount(val, 'Hạn mức ví khởi tạo')
  };
}

export function setFieldError(inputEl, message) {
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

export function validateField(inputEl, validators) {
  if (!inputEl) return true;
  const validator = validators[inputEl.id];
  if (!validator) return true;
  const errorMsg = validator(inputEl.value.trim());
  setFieldError(inputEl, errorMsg);
  return !errorMsg;
}

export function validateFormFields(fieldIds, validators) {
  let firstInvalid = null;
  fieldIds.forEach((id) => {
    const el = document.getElementById(id);
    if (!validateField(el, validators) && !firstInvalid) firstInvalid = el;
  });
  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }
  return true;
}

export function bindValidationListeners(validators) {
  Object.keys(validators).forEach((fieldId) => {
    const inputEl = document.getElementById(fieldId);
    if (!inputEl || inputEl.dataset.authValBound === 'true') return;
    inputEl.dataset.authValBound = 'true';
    inputEl.addEventListener('blur', () => validateField(inputEl, validators));
    inputEl.addEventListener('input', () => {
      if (inputEl.classList.contains('is-invalid')) validateField(inputEl, validators);
    });
  });
}

export function clearContainerValidation(rootSelector = document) {
  const inputs = Array.isArray(rootSelector) ? rootSelector : [rootSelector];
  inputs.forEach((entry) => {
    const scope = typeof entry === 'string'
      ? document.querySelectorAll(entry)
      : [entry];
    scope.forEach((node) => {
      if (!node || typeof node.querySelectorAll !== 'function') return;
      node.querySelectorAll('.form-control').forEach((el) => {
        el.classList.remove('is-invalid');
        el.removeAttribute('aria-invalid');
      });
      node.querySelectorAll('.auth-field-error').forEach((el) => {
        el.textContent = '';
        el.classList.remove('is-visible');
      });
    });
  });
}

export function bindPasswordToggles(root = document) {
  root.querySelectorAll('.password-toggle-btn').forEach((btn) => {
    if (btn.dataset.toggleBound === 'true') return;
    btn.dataset.toggleBound = 'true';
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-target');
      const inputEl = targetId ? document.getElementById(targetId) : null;
      if (!inputEl) return;
      const visible = inputEl.type === 'password';
      inputEl.type = visible ? 'text' : 'password';
      btn.innerHTML = visible ? EYE_OFF_ICON_SVG : EYE_ICON_SVG;
      const label = visible ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
      btn.setAttribute('title', label);
    });
  });
}
