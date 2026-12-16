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
  validateSellerAuctionForm,
  validateAuthorAndYear,
  validateAuthorName,
  validateLogicalYear,
  validateCategorySpecs,
  validateOptionalAppraisal,
  getCategorySpecSchema
} from '../src/js/utils/seller-form-validation.js';
import { getBaseRooms } from '../src/js/core/seed-data.js';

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
assert.equal(validateImageFile({ name: 'photo.jpeg', type: 'image/jpeg', size: 2048 }).valid, true);
assert.equal(validateImageFile({ name: 'PHOTO.JPEG', type: 'image/pjpeg', size: 2048 }).valid, true);
assert.equal(validateImageFile({ name: 'windows-save.jfif', type: 'image/jpeg', size: 2048 }).valid, true);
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

// 11. 2-Layer Author & Year validation (Vietnamese diacritics + English "." / "-" + logical year bounds)
assert.equal(validateAuthorName('Nguyễn Tư Nghiêm').valid, true);
assert.equal(validateAuthorName('J. M. W. Turner').valid, true);
assert.equal(validateAuthorName('J.M.W. Turner').valid, true);
assert.equal(validateAuthorName('Jean-Michel Basquiat').valid, true);
assert.equal(validateAuthorName('Nguyễn Văn 123').valid, false);
assert.equal(validateAuthorName('---').valid, false);
assert.equal(validateAuthorName('<script>').valid, false);

assert.equal(validateLogicalYear('1985', { minYear: 1000, maxYear: 2026 }).valid, true);
assert.equal(validateLogicalYear('0000', { minYear: 1000, maxYear: 2026 }).valid, false);
assert.equal(validateLogicalYear('2099', { minYear: 1000, maxYear: 2026 }).valid, false);
assert.equal(validateLogicalYear('999', { minYear: 1000, maxYear: 2026 }).valid, false);
assert.equal(validateLogicalYear('1985a', { minYear: 1000, maxYear: 2026 }).valid, false);

const artValidVn = validateAuthorAndYear('Nguyễn Tư Nghiêm (1985)', { maxYear: 2026 });
assert.equal(artValidVn.valid, true);
assert.equal(artValidVn.formatted, 'Nguyễn Tư Nghiêm (1985)');

const artValidEnDot = validateAuthorAndYear('J. M. W. Turner (1840)', { maxYear: 2026 });
assert.equal(artValidEnDot.valid, true);
assert.equal(artValidEnDot.formatted, 'J. M. W. Turner (1840)');

const artValidEnHyphen = validateAuthorAndYear('Jean-Michel Basquiat (1982)', { maxYear: 2026 });
assert.equal(artValidEnHyphen.valid, true);
assert.equal(artValidEnHyphen.formatted, 'Jean-Michel Basquiat (1982)');

assert.equal(validateAuthorAndYear('Nguyễn Văn A (2099)', { maxYear: 2026 }).valid, false);
assert.equal(validateAuthorAndYear('Nguyễn Văn A (0000)', { maxYear: 2026 }).valid, false);
assert.equal(validateAuthorAndYear('Nguyễn Văn A 1985', { maxYear: 2026 }).valid, false);
assert.equal(validateAuthorAndYear('12345 (1985)', { maxYear: 2026 }).valid, false);

// 12. Dynamic 5-category spec schemas & split field combining
const artSpecsCheck = validateCategorySpecs('art', {
  artAuthorYear: { author: '  Nguyễn Tư Nghiêm  ', year: '1985' },
  artMaterial: 'Sơn mài trên vóc',
  artSize: '80 x 120 cm',
  artFrameCert: { frame: 'Nguyên bản', cert: 'kèm giấy giám định' }
}, 2026);
assert.equal(artSpecsCheck.valid, true);
assert.deepEqual(artSpecsCheck.specs, {
  'Tác giả & Năm sáng tác': 'Nguyễn Tư Nghiêm (1985)',
  'Chất liệu': 'Sơn mài trên vóc',
  'Kích thước': '80 x 120 cm',
  'Tình trạng khung & Chứng nhận': 'Nguyên bản, kèm giấy giám định'
});

const artSpecsBadYear = validateCategorySpecs('art', {
  artAuthorYear: { author: 'Claude Monet', year: '2099' },
  artMaterial: 'Sơn dầu trên toan',
  artSize: '65 x 81 cm',
  artFrameCert: { frame: 'Nguyên bản', cert: 'kèm chứng thư' }
}, 2026);
assert.equal(artSpecsBadYear.valid, false);
assert.equal(artSpecsBadYear.fields.artAuthorYear.partResults.year.valid, false);

const hypercarSpecsCheck = validateCategorySpecs('hypercars', {
  carYear: '2024',
  carOdo: '1.200 km',
  carPowertrain: { engine: '4.0L V8 Twin-Turbo', gearbox: 'PDK 7 cấp' },
  carOriginLegal: { origin: 'Nhập khẩu chính hãng', legal: 'HQCN' }
}, 2026);
assert.equal(hypercarSpecsCheck.valid, true);
assert.deepEqual(hypercarSpecsCheck.specs, {
  'Năm sản xuất': '2024',
  'Số ODO': '1.200 km',
  'Động cơ & Hộp số': '4.0L V8 Twin-Turbo, PDK 7 cấp',
  'Xuất xứ / Pháp lý': 'Nhập khẩu chính hãng, HQCN'
});

// 13. All 14 base demo seed rooms match their category's exact 4-spec schema keys
const baseRooms = getBaseRooms();
assert.equal(baseRooms.length, 14);
for (const room of baseRooms) {
  const expectedKeys = getCategorySpecSchema(room.category).map((f) => f.specKey);
  assert.deepEqual(
    Object.keys(room.specs),
    expectedKeys,
    `Demo room ${room.roomId} (${room.category}) specs keys should match schema`
  );
}

// 14. Optional appraisal sanitization (empty -> {}, partial -> only filled keys)
const emptyAppraisal = validateOptionalAppraisal({ inspector: '  ', score: '', certNo: '', provenance: '' });
assert.equal(emptyAppraisal.valid, true);
assert.equal(emptyAppraisal.hasAny, false);
assert.deepEqual(emptyAppraisal.appraisal, {});

const partialAppraisal = validateOptionalAppraisal({ inspector: 'Viện Giám Định Nghệ Thuật', score: '', certNo: 'CERT-01', provenance: '' });
assert.equal(partialAppraisal.valid, true);
assert.equal(partialAppraisal.hasAny, true);
assert.deepEqual(partialAppraisal.appraisal, { inspector: 'Viện Giám Định Nghệ Thuật', certNo: 'CERT-01' });

const unsafeAppraisal = validateOptionalAppraisal({ inspector: '<script>alert(1)</script>' });
assert.equal(unsafeAppraisal.valid, false);

const dynamicFormValid = validateSellerAuctionForm(createValidPayload({
  category: 'art',
  specValues: {
    artAuthorYear: { author: 'J. M. W. Turner', year: '1840' },
    artMaterial: 'Sơn dầu trên toan',
    artSize: '90 x 122 cm',
    artFrameCert: { frame: 'Nguyên bản', cert: 'kèm giấy giám định' }
  },
  appraisal: {}
}));
assert.equal(dynamicFormValid.valid, true);
assert.equal(dynamicFormValid.sanitized.specs['Tác giả & Năm sáng tác'], 'J. M. W. Turner (1840)');
assert.deepEqual(dynamicFormValid.sanitized.appraisal, {});

// 15. Multi-image gallery validation (1..5 images, supports local asset, /api/media/*, https, dataURL)
assert.equal(validateImageSource({ images: [] }).valid, false);
const multiValid = validateImageSource({
  images: [
    '/api/media/img-0123456789abcdef01234567',
    'assets/images/patek_nautilus_caseback.webp',
    'https://example.com/photo3.jpg',
    'data:image/webp;base64,UklGRg==',
    'assets/images/patek_nautilus_gold.webp'
  ]
});
assert.equal(multiValid.valid, true);
assert.equal(multiValid.value, '/api/media/img-0123456789abcdef01234567');
assert.equal(multiValid.images.length, 5);

const multiTooMany = validateImageSource({
  images: [
    'assets/images/nautilus-5711r.webp',
    'assets/images/patek_nautilus_caseback.webp',
    'assets/images/patek_nautilus_profile.webp',
    'assets/images/gt3rs-weissach.webp',
    'assets/images/f8-tributo.webp',
    'assets/images/leica-m6-titanium.webp'
  ]
});
assert.equal(multiTooMany.valid, false);

const multiBadEntry = validateImageSource({
  images: ['assets/images/nautilus-5711r.webp', 'javascript:alert(1)']
});
assert.equal(multiBadEntry.valid, false);

const multiFormPayload = validateSellerAuctionForm(createValidPayload({
  imageState: {
    images: [
      '/api/media/img-abcdef0123456789abcdef01',
      'assets/images/patek_nautilus_caseback.webp',
      'assets/images/patek_nautilus_profile.webp'
    ]
  }
}));
assert.equal(multiFormPayload.valid, true);
assert.equal(multiFormPayload.sanitized.imageUrl, '/api/media/img-abcdef0123456789abcdef01');
assert.equal(multiFormPayload.sanitized.images.length, 3);

console.log('sellerValidation.test.mjs: all assertions passed');
