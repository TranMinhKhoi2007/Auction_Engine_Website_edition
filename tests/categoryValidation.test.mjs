import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auctionApi } from '../server/auction-api.js';
import {
  CATEGORY_LIMITS,
  SLUG_REGEX,
  normalizeCategoryName,
  slugifyCategoryName,
  validateCategoryName,
  validateCategorySlug,
  validateCategoryDesc,
  validateCategoryForm
} from '../src/js/utils/category-validation.js';
import {
  CANONICAL_CATEGORY_NAMES,
  normalizeCategorySlug,
  formatCategorySentenceCase,
  resolveCategoryDisplayName
} from '../src/js/core/categories.js';

const existingCats = [
  { slug: 'dong-ho', name: 'Đồng hồ', desc: '' },
  { slug: 'rare-wine', name: 'Rượu vang', desc: '' }
];

// 1. Whitespace normalization
assert.equal(normalizeCategoryName('  Đồng   hồ  '), 'Đồng hồ');
assert.equal(normalizeCategoryName('   '), '');
assert.equal(normalizeCategoryName('Siêu   xe   &   Mô tô   hiếm'), 'Siêu xe & Mô tô hiếm');

// 2. Vietnamese slug generation
assert.equal(slugifyCategoryName('Rượu vang quý hiếm'), 'ruou-vang-quy-hiem');
assert.equal(slugifyCategoryName('Đồng hồ Cơ Thụy Sĩ'), 'dong-ho-co-thuy-si');
assert.equal(slugifyCategoryName('Siêu xe & Mô tô / Cổ vật 19-20'), 'sieu-xe-mo-to-co-vat-19-20');
const veryLongName = 'Bộ sưu tập đồng hồ cơ cổ điển phiên bản giới hạn toàn cầu năm 2026';
const longSlug = slugifyCategoryName(veryLongName);
assert.ok(longSlug.length <= CATEGORY_LIMITS.SLUG_MAX);
assert.equal(SLUG_REGEX.test(longSlug), true);

// 3. Name validation rules
assert.equal(validateCategoryName('   ', existingCats).valid, false);
assert.equal(validateCategoryName('A', existingCats).valid, false);
assert.equal(validateCategoryName('X'.repeat(51), existingCats).valid, false);
assert.equal(validateCategoryName('<script>alert(1)</script>', existingCats).valid, false);
assert.equal(validateCategoryName('Đồng hồ @#$', existingCats).valid, false);
assert.equal(validateCategoryName('---', existingCats).valid, false);
assert.equal(validateCategoryName('  đồng   hồ ', existingCats).valid, false); // Case-insensitive duplicate after normalize

const validNameRes = validateCategoryName('  Siêu xe & Mô tô / Hiếm  ', existingCats);
assert.equal(validNameRes.valid, true);
assert.equal(validNameRes.value, 'Siêu xe & Mô tô / Hiếm');

// 4. Slug validation rules
assert.equal(validateCategorySlug('', existingCats).valid, false);
assert.equal(validateCategorySlug('a', existingCats).valid, false);
assert.equal(validateCategorySlug('a'.repeat(61), existingCats).valid, false);
assert.equal(validateCategorySlug('Rare-Wine-New', existingCats).valid, false);
assert.equal(validateCategorySlug('rare wine', existingCats).valid, false);
assert.equal(validateCategorySlug('rượu-vang-mới', existingCats).valid, false);
assert.equal(validateCategorySlug('-rare-wine', existingCats).valid, false);
assert.equal(validateCategorySlug('rare-wine-', existingCats).valid, false);
assert.equal(validateCategorySlug('rare--wine', existingCats).valid, false);
for (const reserved of ['admin', 'all', 'new', 'search']) {
  assert.equal(validateCategorySlug(reserved, existingCats).valid, false);
}
assert.equal(validateCategorySlug('dong-ho', existingCats).valid, false);
assert.equal(validateCategorySlug('ruou-vang-quy-hiem', existingCats).valid, true);

// 5. Description validation rules
const emptyDesc = validateCategoryDesc('   ');
assert.equal(emptyDesc.valid, true);
assert.equal(emptyDesc.value, '');
const okDesc = validateCategoryDesc('  Tuyển tập Bordeaux Grand Cru  ');
assert.equal(okDesc.valid, true);
assert.equal(okDesc.value, 'Tuyển tập Bordeaux Grand Cru');
assert.equal(validateCategoryDesc('a'.repeat(200)).valid, true);
assert.equal(validateCategoryDesc('a'.repeat(201)).valid, false);
assert.equal(validateCategoryDesc('<b>XSS</b>').valid, false);

// 6. Combined form validation
const formErr = validateCategoryForm({ name: 'Đồng hồ', slug: 'admin', desc: 'x'.repeat(205) }, existingCats);
assert.equal(formErr.valid, false);
assert.ok(formErr.errors.name);
assert.ok(formErr.errors.slug);
assert.ok(formErr.errors.desc);

// 7. End-to-end backend auctionApi enforcement
const dir = mkdtempSync(join(tmpdir(), 'auction-cat-'));
const api = auctionApi(dir);
let cookie = '';
async function call(action, ...args) {
  const req = {
    url: '/api/auction',
    method: action ? 'POST' : 'GET',
    headers: { cookie, 'content-type': 'application/json', host: 'localhost' },
    async *[Symbol.asyncIterator]() {
      yield Buffer.from(JSON.stringify({ action, args }));
    }
  };
  let reply;
  await api(
    req,
    {
      setHeader(k, v) { if (k === 'Set-Cookie') cookie = v.split(';')[0]; },
      end(body) { reply = JSON.parse(body); }
    },
    () => {}
  );
  return reply;
}

assert.equal((await call('login', 'admin', process.env.AUCTION_ADMIN_PASSWORD || 'admin')).result?.success, true);

// Reject invalid slug & reserved slug
const badSlugRes = await call('addCategory', { name: 'Rượu vang mới', slug: 'admin', desc: '' });
assert.ok(!badSlugRes.result?.success);
assert.ok(badSlugRes.errors?.slug);

// Accept valid category and verify normalized persistence
const goodRes = await call('addCategory', {
  name: '  Rượu   vang   quý hiếm  ',
  slug: 'ruou-vang-quy-hiem',
  desc: '  Tuyển tập Bordeaux Grand Cru  '
});
assert.equal(goodRes.result?.success, true);
assert.equal(goodRes.result?.category?.name, 'Rượu vang quý hiếm');
assert.equal(goodRes.result?.category?.desc, 'Tuyển tập Bordeaux Grand Cru');

// Reject case-insensitive duplicate name in DB
const dupNameRes = await call('addCategory', {
  name: 'rượu vang quý hiếm',
  slug: 'ruou-vang-phap-2',
  desc: ''
});
assert.ok(!dupNameRes.result?.success);
assert.ok(dupNameRes.errors?.name);

// 8. Canonical category normalization & sentence-case taxonomy
assert.equal(normalizeCategorySlug('memorabilia'), 'antiques');
assert.equal(normalizeCategorySlug('  ANTIQUES '), 'antiques');
assert.equal(formatCategorySentenceCase('THIẾT BỊ CÔNG NGHỆ'), 'Thiết bị công nghệ');
assert.equal(formatCategorySentenceCase('Đồng Hồ Cao Cấp & Cổ Điển'), 'Đồng hồ cao cấp & cổ điển');
assert.equal(resolveCategoryDisplayName('memorabilia', 'KỶ VẬT & THỜI TRANG'), CANONICAL_CATEGORY_NAMES.antiques);
assert.equal(resolveCategoryDisplayName('tech', 'THIẾT BỊ CÔNG NGHỆ'), 'Thiết bị công nghệ');
assert.equal(resolveCategoryDisplayName('hypercars', 'Siêu xe & Mô tô hiếm'), 'Siêu xe & xe cổ điển');
assert.equal(resolveCategoryDisplayName('watches', 'Đồng hồ Cơ Thụy Sĩ'), 'Đồng hồ cao cấp & cổ điển');
assert.equal(resolveCategoryDisplayName('art', 'Tranh Nghệ Thuật'), 'Tranh nghệ thuật');
assert.equal(
  resolveCategoryDisplayName('ruou-vang-quy-hiem', 'RƯỢU VANG QUÝ HIẾM', [{ slug: 'ruou-vang-quy-hiem', name: 'Rượu Vang Quý Hiếm' }]),
  'Rượu vang quý hiếm'
);

// End-to-end createRoom normalization for legacy memorabilia & uppercase categoryName
const antiqueRes = await call('createRoom', {
  title: 'Bình gốm Chu Đậu thế kỷ XV',
  shortDesc: 'Hiện vật gốm cổ nguyên bản có hồ sơ giám định.',
  category: 'memorabilia',
  categoryName: 'KỶ VẬT & THỜI TRANG',
  startPrice: 150000000,
  stepPrice: 5000000,
  durationMinutes: 15
});
assert.equal(antiqueRes.result?.success, true);
assert.equal(antiqueRes.result?.room?.category, 'antiques');
assert.equal(antiqueRes.result?.room?.categoryName, 'Đồ cổ & cổ vật');

const techRes = await call('createRoom', {
  title: 'Máy ảnh Leica M6 phiên bản sưu tầm',
  shortDesc: 'Phiên bản giới hạn nguyên hộp kèm chứng thư.',
  category: 'tech',
  categoryName: 'THIẾT BỊ CÔNG NGHỆ',
  startPrice: 200000000,
  stepPrice: 5000000,
  durationMinutes: 15
});
assert.equal(techRes.result?.success, true);
assert.equal(techRes.result?.room?.category, 'tech');
assert.equal(techRes.result?.room?.categoryName, 'Thiết bị công nghệ');

console.log('CATEGORY_VALIDATION_TESTS_PASSED');
