import assert from 'node:assert/strict';
import {
  SELLER_FORM_LIMITS,
  validateTitle,
  validateShortDesc,
  validateYear,
  validateOrigin,
  validateCondition,
  validateImageFile,
  validateImageSource,
  validateStartPrice,
  validateStepPrice,
  validateDurationFields,
  validateTermsAgreement,
  computeSafeAuctionPricing,
  validateSellerAuctionForm
} from '../src/js/utils/seller-form-validation.js';

function createValidPayload(overrides = {}) {
  return {
    title: 'Patek Philippe Nautilus 5711/1R',
    shortDesc: 'Đồng hồ vàng hồng 18K chính hãng, đầy đủ hộp sổ và chứng thư Geneva.',
    century: '2023',
    origin: 'Chính Hãng',
    condition: '',
    imageState: {
      selectedPresetUrl: 'assets/images/patek_nautilus_gold.webp',
      imageUrlInput: '',
      uploadedImageDataUrl: '',
      uploadedFileError: '',
      urlImageLoadStatus: 'idle'
    },
    startPrice: '1500000000',
    stepPrice: '50000000',
    hours: '0',
    minutes: '15',
    seconds: '0',
    termsAgree: true,
    ...overrides
  };
}

// 1. Title rules (5-120 chars, no whitespace-only)
assert.equal(validateTitle('     ').valid, false);
assert.equal(validateTitle(' abcd ').valid, false);
assert.equal(validateTitle('Abcde').valid, true);
assert.equal(validateTitle('A'.repeat(120)).valid, true);
assert.equal(validateTitle('A'.repeat(121)).valid, false);

// 2. Short description (>= 20 trimmed chars)
assert.equal(validateShortDesc('   Ngắn quá   ').valid, false);
assert.equal(validateShortDesc('X'.repeat(19)).valid, false);
assert.equal(validateShortDesc('X'.repeat(20)).valid, true);

// 3. Year rules (integer 1000..2026)
assert.equal(validateYear('').valid, false);
assert.equal(validateYear('999').valid, false);
assert.equal(validateYear('1000').valid, true);
assert.equal(validateYear('1450').valid, true);
assert.equal(validateYear('2026').valid, true);
assert.equal(validateYear('2027').valid, false);
assert.equal(validateYear('2023.5').valid, false);
assert.equal(validateYear('-1990').valid, false);

// 4. Origin rules (>= 2 trimmed chars, empty fails)
assert.equal(validateOrigin('Chính Hãng').valid, true);
assert.equal(validateOrigin('   ').valid, false);
assert.equal(validateOrigin('A').valid, false);
assert.equal(validateOrigin('Ý').valid, false);
assert.equal(validateOrigin('Đức').valid, true);

// 5. Condition optional fallback (never uses placeholder, defaults to "Đang cập nhật")
const blankCondition = validateCondition('   ');
assert.equal(blankCondition.valid, true);
assert.equal(blankCondition.value, SELLER_FORM_LIMITS.CONDITION_DEFAULT);
assert.equal(validateCondition('ab').valid, false);
assert.equal(validateCondition('Mới 99%').valid, true);

// 6. Image upload + URL + preset exclusivity
assert.equal(validateImageFile({ name: 'ok.webp', type: 'image/webp', size: 1024 }).valid, true);
assert.equal(validateImageFile({ name: 'bad.gif', type: 'image/gif', size: 1024 }).valid, false);
assert.equal(validateImageFile({ name: 'huge.png', type: 'image/png', size: 5 * 1024 * 1024 }).valid, false);
assert.equal(validateImageSource({}).valid, false);
assert.equal(validateImageSource({ imageUrlInput: 'ftp://example.com/a.jpg' }).valid, false);
assert.equal(validateImageSource({ imageUrlInput: 'https://example.com/a.jpg', urlImageLoadStatus: 'error' }).valid, false);
assert.equal(validateImageSource({ imageUrlInput: 'https://example.com/a.jpg', urlImageLoadStatus: 'loaded' }).valid, true);
assert.equal(validateImageSource({ uploadedImageDataUrl: 'data:image/jpeg;base64,abc' }).valid, true);

// 7. Start price & step price rules
assert.equal(validateStartPrice('').valid, false);
assert.equal(validateStartPrice('0').valid, false);
assert.equal(validateStartPrice('-100000').valid, false);
assert.equal(validateStartPrice('99999').valid, false);
const minValidStart = validateStartPrice('100000');
assert.equal(minValidStart.valid, true);
assert.equal(validateStepPrice('9999', minValidStart).valid, false);
assert.equal(validateStepPrice('10000', minValidStart).valid, true);
assert.equal(validateStepPrice('50000', minValidStart).valid, true);
assert.equal(validateStepPrice('50001', minValidStart).valid, false);

// 8. Duration bounds (60s..86400s, no negative, minutes/seconds 0..59)
assert.equal(validateDurationFields('0', '0', '59').valid, false);
assert.equal(validateDurationFields('0', '1', '0').valid, true);
assert.equal(validateDurationFields('24', '0', '0').valid, true);
assert.equal(validateDurationFields('24', '0', '1').valid, false);
assert.equal(validateDurationFields('25', '0', '0').valid, false);
assert.equal(validateDurationFields('0', '60', '0').valid, false);
assert.equal(validateDurationFields('-1', '15', '0').valid, false);

// 9. Terms & safe realtime pricing (0 ₫ fallback, never NaN)
assert.equal(validateTermsAgreement(false).valid, false);
assert.deepEqual(computeSafeAuctionPricing('', '-50000', false, false), {
  safeStartPrice: 0,
  safeStepPrice: 0,
  depositAmount: 0
});
assert.deepEqual(computeSafeAuctionPricing('abc', '100', true, false), {
  safeStartPrice: 0,
  safeStepPrice: 100,
  depositAmount: 0
});

// 10. Full form aggregate validation
const validResult = validateSellerAuctionForm(createValidPayload());
assert.equal(validResult.valid, true);
assert.equal(validResult.sanitized.condition, 'Đang cập nhật');
assert.equal(validResult.sanitized.depositAmount, 225000000);
assert.equal(validResult.sanitized.totalSeconds, 900);

const invalidAll = validateSellerAuctionForm(createValidPayload({
  title: '   ',
  shortDesc: 'Quá ngắn',
  century: '999',
  origin: '',
  imageState: {},
  startPrice: '0',
  stepPrice: '5000',
  minutes: '0',
  seconds: '30',
  termsAgree: false
}));
assert.equal(invalidAll.valid, false);
for (const key of ['title', 'shortDesc', 'century', 'origin', 'image', 'startPrice', 'stepPrice', 'duration', 'terms']) {
  assert.equal(invalidAll.fields[key].valid, false, `Expected ${key} to fail validation`);
}

console.log('sellerValidation.test.mjs: all assertions passed');
