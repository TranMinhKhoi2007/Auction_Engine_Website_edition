/**
 * @module utils/category-validation
 * Shared category form validation & slugification rules for Admin UI and Store/API.
 */

export const CATEGORY_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 50,
  SLUG_MIN: 2,
  SLUG_MAX: 60,
  DESC_MAX: 200
};

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Letters (incl. Vietnamese), digits, spaces, and basic connectors (&, -, /).
const CATEGORY_NAME_ALLOWED_REGEX = /^[\p{L}\p{N}\s&/-]+$/u;
const HAS_ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u;

export const RESERVED_CATEGORY_SLUGS = new Set([
  'admin',
  'all',
  'new',
  'search',
  'login',
  'register',
  'dashboard',
  'welcome',
  'api',
  'null',
  'undefined'
]);

/**
 * Trim ends and collapse consecutive whitespace into a single space.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeCategoryName(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Convert a category name (with Vietnamese diacritics) into a URL-safe slug.
 * @param {string} rawName
 * @returns {string}
 */
export function slugifyCategoryName(rawName) {
  const ascii = normalizeCategoryName(rawName)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (ascii.length <= CATEGORY_LIMITS.SLUG_MAX) {
    return ascii;
  }
  return ascii.slice(0, CATEGORY_LIMITS.SLUG_MAX).replace(/-+$/g, '');
}

/**
 * Validate category display name against required, length, charset, and uniqueness rules.
 * @param {string} rawName
 * @param {Array<Object>} [existingCats=[]]
 * @returns {{ valid: boolean, value: string, message: string }}
 */
export function validateCategoryName(rawName, existingCats = []) {
  const value = normalizeCategoryName(rawName);
  if (!value) {
    return { valid: false, value, message: 'Vui lòng nhập tên danh mục.' };
  }
  if (value.length < CATEGORY_LIMITS.NAME_MIN || value.length > CATEGORY_LIMITS.NAME_MAX) {
    return {
      valid: false,
      value,
      message: `Tên danh mục phải từ ${CATEGORY_LIMITS.NAME_MIN} đến ${CATEGORY_LIMITS.NAME_MAX} ký tự.`
    };
  }
  if (!CATEGORY_NAME_ALLOWED_REGEX.test(value) || !HAS_ALPHANUMERIC_REGEX.test(value)) {
    return {
      valid: false,
      value,
      message: 'Tên danh mục chỉ gồm chữ tiếng Việt, số, dấu cách và &, -, /.'
    };
  }

  const normalizedKey = value.toLocaleLowerCase('vi');
  const duplicate = Array.isArray(existingCats) && existingCats.some((cat) => (
    normalizeCategoryName(cat?.name).toLocaleLowerCase('vi') === normalizedKey
  ));
  if (duplicate) {
    return { valid: false, value, message: `Danh mục "${value}" đã tồn tại.` };
  }

  return { valid: true, value, message: '' };
}

/**
 * Validate category URL slug against URL format, length, reserved routes, and uniqueness.
 * @param {string} rawSlug
 * @param {Array<Object>} [existingCats=[]]
 * @returns {{ valid: boolean, value: string, message: string }}
 */
export function validateCategorySlug(rawSlug, existingCats = []) {
  const value = String(rawSlug || '').trim();
  if (!value) {
    return { valid: false, value, message: 'Vui lòng nhập mã đường dẫn (slug).' };
  }
  if (value.length < CATEGORY_LIMITS.SLUG_MIN || value.length > CATEGORY_LIMITS.SLUG_MAX) {
    return {
      valid: false,
      value,
      message: `Mã đường dẫn phải từ ${CATEGORY_LIMITS.SLUG_MIN} đến ${CATEGORY_LIMITS.SLUG_MAX} ký tự.`
    };
  }
  if (!SLUG_REGEX.test(value)) {
    return {
      valid: false,
      value,
      message: 'Slug chỉ gồm chữ thường a-z không dấu, số 0-9 và gạch ngang (-) ở giữa.'
    };
  }
  if (RESERVED_CATEGORY_SLUGS.has(value)) {
    return {
      valid: false,
      value,
      message: `Mã đường dẫn "${value}" trùng với từ khóa hệ thống.`
    };
  }

  const duplicate = Array.isArray(existingCats) && existingCats.some((cat) => (
    String(cat?.slug || '').trim().toLowerCase() === value
  ));
  if (duplicate) {
    return { valid: false, value, message: `Mã đường dẫn "${value}" đã tồn tại.` };
  }

  return { valid: true, value, message: '' };
}

/**
 * Validate optional short description (trimmed, max length, no HTML tags).
 * @param {string} rawDesc
 * @returns {{ valid: boolean, value: string, message: string }}
 */
export function validateCategoryDesc(rawDesc) {
  const value = String(rawDesc || '').trim();
  if (!value) {
    return { valid: true, value: '', message: '' };
  }
  if (/[<>]/.test(value)) {
    return {
      valid: false,
      value,
      message: 'Mô tả ngắn không được chứa thẻ HTML (<, >).'
    };
  }
  if (value.length > CATEGORY_LIMITS.DESC_MAX) {
    return {
      valid: false,
      value,
      message: `Mô tả ngắn tối đa ${CATEGORY_LIMITS.DESC_MAX} ký tự.`
    };
  }
  return { valid: true, value, message: '' };
}

/**
 * Validate the full category creation payload and return normalized values + per-field errors.
 * @param {{ name?: string, slug?: string, desc?: string }} payload
 * @param {Array<Object>} [existingCats=[]]
 * @returns {{
 *   valid: boolean,
 *   data: { name: string, slug: string, desc: string },
 *   errors: { name: string, slug: string, desc: string },
 *   firstError: string
 * }}
 */
export function validateCategoryForm(payload = {}, existingCats = []) {
  const nameRes = validateCategoryName(payload.name, existingCats);
  const slugRes = validateCategorySlug(payload.slug, existingCats);
  const descRes = validateCategoryDesc(payload.desc);

  const errors = {
    name: nameRes.valid ? '' : nameRes.message,
    slug: slugRes.valid ? '' : slugRes.message,
    desc: descRes.valid ? '' : descRes.message
  };
  const firstError = errors.name || errors.slug || errors.desc || '';

  return {
    valid: nameRes.valid && slugRes.valid && descRes.valid,
    data: {
      name: nameRes.value,
      slug: slugRes.value,
      desc: descRes.value
    },
    errors,
    firstError
  };
}
