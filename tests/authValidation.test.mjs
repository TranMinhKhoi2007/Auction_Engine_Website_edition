import assert from 'node:assert/strict';
import {
  EMAIL_REGEX,
  normalizeLeadingZerosNumeric,
  validatePositiveAmount,
  createAuthValidatorMap,
  clearContainerValidation
} from '../src/js/utils/auth-validation.js';

// 1. Leading zero normalization regex /^0+(?=\d)/
assert.equal(normalizeLeadingZerosNumeric('0000000003999000'), '3999000');
assert.equal(normalizeLeadingZerosNumeric('0000'), '0');
assert.equal(normalizeLeadingZerosNumeric('0050'), '50');
assert.equal(normalizeLeadingZerosNumeric(''), '');
assert.equal(normalizeLeadingZerosNumeric('   '), '');
assert.equal(normalizeLeadingZerosNumeric('001.000.000'), '1000000');
assert.equal(normalizeLeadingZerosNumeric('00abc3999000đ'), '3999000');

// 2. Positive amount validation (Register balance & Wallet Top-Up)
assert.ok(validatePositiveAmount('', 'Số tiền nạp').length > 0);
assert.ok(validatePositiveAmount('0', 'Số tiền nạp').length > 0);
assert.ok(validatePositiveAmount('0000', 'Số tiền nạp').length > 0);
assert.equal(validatePositiveAmount('0000000003999000', 'Số tiền nạp'), '');
assert.equal(validatePositiveAmount('500000000', 'Hạn mức ví khởi tạo'), '');

// 3. Shared Auth Validators work consistently for both login-page and welcome modal IDs
const loginValidators = createAuthValidatorMap({
  loginEmailId: 'login-email',
  loginPasswordId: 'login-password',
  regFullnameId: 'reg-fullname',
  regEmailId: 'reg-email',
  regPasswordId: 'reg-password',
  regBalanceId: 'reg-balance'
});
assert.ok(loginValidators['login-email']('   '));
assert.equal(loginValidators['login-email']('#PD-6651'), '');
assert.ok(loginValidators['login-password'](''));
assert.equal(loginValidators['login-password']('admin'), '');
assert.ok(loginValidators['reg-fullname']('A'));
assert.equal(loginValidators['reg-fullname']('Hoàng Long'), '');
assert.ok(loginValidators['reg-email']('bad-email'));
assert.equal(loginValidators['reg-email']('hoanglong@collector.io'), '');
assert.ok(loginValidators['reg-password']('12345'));
assert.equal(loginValidators['reg-password']('123456'), '');
assert.ok(loginValidators['reg-balance']('0000'));
assert.equal(loginValidators['reg-balance']('0000000003999000'), '');
assert.equal(EMAIL_REGEX.test('user@domain.com'), true);

// 4. clearContainerValidation supports array of selectors without throwing
const cleared = [];
globalThis.document = {
  querySelectorAll: (sel) => [{
    querySelectorAll: () => [{
      classList: { remove: (c) => cleared.push(sel + ':' + c) },
      removeAttribute: (a) => cleared.push(sel + ':' + a),
      textContent: 'err'
    }]
  }]
};
clearContainerValidation(['#auth-login-form', '#auth-register-form']);
assert.ok(cleared.some((x) => x.includes('#auth-login-form:is-invalid')));
assert.ok(cleared.some((x) => x.includes('#auth-register-form:is-visible')));

console.log('AUTH_VALIDATION_TESTS_PASSED');
