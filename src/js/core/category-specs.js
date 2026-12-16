/**
 * Unified category specification schemas and 2-layer validators
 * shared by Seller Studio, Demo Seed Data, Store, and Unit Tests.
 */

import { normalizeCategorySlug } from './categories.js';

export const UNSAFE_SPEC_CHARS_RE = /[<>"'`\\]/;

/**
 * Layer 1 Regex for author names:
 * Supports Vietnamese Unicode diacritics, English names, initials with ".", and hyphenated names with "-".
 * Disallows digits, HTML/quote chars, and bare punctuation.
 */
export const AUTHOR_NAME_RE = /^\p{L}+(?:[.-]\p{L}+)*\.?(?:\s+\p{L}+(?:[.-]\p{L}+)*\.?)*$/u;

/**
 * Layer 1 Combined Regex for single-string "Tên tác giả (Năm)" format.
 */
export const AUTHOR_AND_YEAR_RE = /^(\p{L}+(?:[.-]\p{L}+)*\.?(?:\s+\p{L}+(?:[.-]\p{L}+)*\.?)*)\s*\((\d{4})\)$/u;

export function getMaxLogicalYear() {
  return Math.max(2026, new Date().getFullYear());
}

/**
 * Validate a logical 4-digit year (Layer 2 check blocking 0000, 2099, etc.).
 */
export function validateLogicalYear(rawYear, {
  minYear = 1000,
  maxYear = getMaxLogicalYear(),
  label = 'Năm'
} = {}) {
  const raw = String(rawYear ?? '').trim();
  if (!raw) {
    return { valid: false, value: '', message: `Vui lòng nhập ${label.toLowerCase()}.` };
  }
  if (!/^\d{4}$/.test(raw)) {
    return { valid: false, value: raw, message: `${label} phải gồm đúng 4 chữ số (ví dụ: 1985).` };
  }
  const year = Number(raw);
  if (raw === '0000' || !Number.isInteger(year) || year < minYear || year > maxYear) {
    return { valid: false, value: raw, message: `${label} không hợp lệ (chỉ chấp nhận từ ${minYear} đến ${maxYear}).` };
  }
  return { valid: true, value: String(year), year, message: '' };
}

/**
 * Validate author name supporting Vietnamese diacritics & English names with "." or "-".
 */
export function validateAuthorName(rawName) {
  const value = String(rawName ?? '').trim();
  if (!value) {
    return { valid: false, value: '', message: 'Vui lòng nhập tên tác giả.' };
  }
  if (UNSAFE_SPEC_CHARS_RE.test(value)) {
    return { valid: false, value, message: 'Tên tác giả không được chứa ký tự đặc biệt (< > " \' ` \\).' };
  }
  if (value.length < 2 || value.length > 80) {
    return { valid: false, value, message: 'Tên tác giả phải từ 2 đến 80 ký tự.' };
  }
  if (!AUTHOR_NAME_RE.test(value)) {
    return {
      valid: false,
      value,
      message: 'Tên tác giả chỉ nhận chữ cái (tiếng Việt/Anh), khoảng trắng, dấu "." hoặc "-".'
    };
  }
  return { valid: true, value, message: '' };
}

/**
 * 2-layer validator for "Tên tác giả (Năm)" format:
 * - Layer 1: Unicode Regex supporting Vietnamese diacritics + English "." / "-" and strict "(YYYY)".
 * - Layer 2: Logical year range check rejecting nonsensical years like 0000 or 2099.
 */
export function validateAuthorAndYear(rawCombined, {
  minYear = 1000,
  maxYear = getMaxLogicalYear()
} = {}) {
  const value = String(rawCombined ?? '').trim();
  if (!value) {
    return {
      valid: false,
      author: '',
      year: null,
      formatted: '',
      message: 'Vui lòng nhập tên tác giả và năm sáng tác theo dạng: Tên tác giả (Năm).'
    };
  }
  if (UNSAFE_SPEC_CHARS_RE.test(value)) {
    return {
      valid: false,
      author: '',
      year: null,
      formatted: value,
      message: 'Thông tin tác giả & năm sáng tác chứa ký tự không hợp lệ.'
    };
  }
  const match = AUTHOR_AND_YEAR_RE.exec(value);
  if (!match) {
    return {
      valid: false,
      author: '',
      year: null,
      formatted: value,
      message: 'Định dạng chưa đúng "Tên tác giả (Năm)" (hỗ trợ tiếng Việt, tiếng Anh có "." hoặc "-", năm 4 chữ số).'
    };
  }
  const author = match[1].trim();
  const yearStr = match[2];
  const authorCheck = validateAuthorName(author);
  if (!authorCheck.valid) {
    return {
      valid: false,
      author,
      year: null,
      formatted: value,
      message: authorCheck.message
    };
  }
  const yearCheck = validateLogicalYear(yearStr, {
    minYear,
    maxYear,
    label: 'Năm sáng tác'
  });
  if (!yearCheck.valid) {
    return {
      valid: false,
      author,
      year: null,
      formatted: value,
      message: yearCheck.message
    };
  }
  return {
    valid: true,
    author,
    year: yearCheck.year,
    formatted: `${author} (${yearCheck.value})`,
    message: ''
  };
}

/**
 * Generic text spec validator (does NOT silently mutate user input).
 */
export function validateSpecText(rawValue, {
  label = 'Thông số',
  minLength = 2,
  maxLength = 120,
  requireDigit = false
} = {}) {
  const value = String(rawValue ?? '').trim();
  if (!value) {
    return { valid: false, value: '', message: `Vui lòng nhập ${label.toLowerCase()}.` };
  }
  if (UNSAFE_SPEC_CHARS_RE.test(value)) {
    return { valid: false, value, message: `${label} không được chứa ký tự đặc biệt (< > " ' \` \\).` };
  }
  if (value.length < minLength || value.length > maxLength) {
    return { valid: false, value, message: `${label} phải từ ${minLength} đến ${maxLength} ký tự.` };
  }
  if (requireDigit && !/\d/.test(value)) {
    return { valid: false, value, message: `${label} cần có giá trị số cụ thể.` };
  }
  return { valid: true, value, message: '' };
}

/**
 * Exact 4-spec schema per category.
 * Compound 2-info fields use `layout: 'split'` with 2 side-by-side inputs (`parts[0]`, `parts[1]`)
 * and combine cleanly via `combine(left, right)` before saving into `room.specs`.
 */
export const CATEGORY_SPEC_SCHEMAS = Object.freeze({
  hypercars: Object.freeze([
    Object.freeze({
      id: 'carYear',
      specKey: 'Năm sản xuất',
      label: 'Năm sản xuất',
      layout: 'single',
      placeholder: '2024',
      inputMode: 'numeric',
      validator: 'year',
      minYear: 1886
    }),
    Object.freeze({
      id: 'carOdo',
      specKey: 'Số ODO',
      label: 'Số ODO',
      layout: 'single',
      placeholder: '1.200 km',
      validator: 'textWithDigit',
      minLength: 1,
      maxLength: 40
    }),
    Object.freeze({
      id: 'carPowertrain',
      specKey: 'Động cơ & Hộp số',
      label: 'Động cơ & Hộp số',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'engine',
          label: 'Động cơ',
          placeholder: '4.0L V8 Twin-Turbo',
          widthRatio: 62,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        }),
        Object.freeze({
          key: 'gearbox',
          label: 'Hộp số',
          placeholder: 'PDK 7 cấp',
          widthRatio: 38,
          validator: 'text',
          minLength: 2,
          maxLength: 60
        })
      ])
    }),
    Object.freeze({
      id: 'carOriginLegal',
      specKey: 'Xuất xứ / Pháp lý',
      label: 'Xuất xứ / Pháp lý',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'origin',
          label: 'Xuất xứ',
          placeholder: 'Nhập khẩu chính hãng',
          widthRatio: 62,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        }),
        Object.freeze({
          key: 'legal',
          label: 'Pháp lý',
          placeholder: 'HQCN',
          widthRatio: 38,
          validator: 'text',
          minLength: 2,
          maxLength: 60
        })
      ])
    })
  ]),

  watches: Object.freeze([
    Object.freeze({
      id: 'watchMovement',
      specKey: 'Loại bộ máy',
      label: 'Loại bộ máy',
      layout: 'single',
      placeholder: 'Automatic Calibre 324 S C',
      validator: 'text',
      minLength: 2,
      maxLength: 100
    }),
    Object.freeze({
      id: 'watchMaterial',
      specKey: 'Chất liệu vỏ & dây',
      label: 'Chất liệu vỏ & dây',
      layout: 'single',
      placeholder: 'Vàng hồng 18K nguyên khối',
      validator: 'text',
      minLength: 2,
      maxLength: 100
    }),
    Object.freeze({
      id: 'watchSize',
      specKey: 'Kích thước mặt (Size)',
      label: 'Kích thước mặt (Size)',
      layout: 'single',
      placeholder: '40 mm',
      validator: 'textWithDigit',
      minLength: 2,
      maxLength: 40
    }),
    Object.freeze({
      id: 'watchAccessories',
      specKey: 'Phụ kiện đi kèm',
      label: 'Phụ kiện đi kèm',
      layout: 'single',
      placeholder: 'Fullbox, đầy đủ hộp và thẻ 2023',
      validator: 'text',
      minLength: 2,
      maxLength: 120
    })
  ]),

  art: Object.freeze([
    Object.freeze({
      id: 'artAuthorYear',
      specKey: 'Tác giả & Năm sáng tác',
      label: 'Tác giả & Năm sáng tác',
      layout: 'split',
      combineStyle: 'paren',
      combinedValidator: 'authorAndYear',
      parts: Object.freeze([
        Object.freeze({
          key: 'author',
          label: 'Tác giả',
          placeholder: 'Nguyễn Tư Nghiêm',
          widthRatio: 70,
          validator: 'authorName'
        }),
        Object.freeze({
          key: 'year',
          label: 'Năm sáng tác',
          placeholder: '1985',
          widthRatio: 30,
          inputMode: 'numeric',
          validator: 'year',
          minYear: 1000
        })
      ])
    }),
    Object.freeze({
      id: 'artMaterial',
      specKey: 'Chất liệu',
      label: 'Chất liệu',
      layout: 'single',
      placeholder: 'Sơn mài trên vóc',
      validator: 'text',
      minLength: 2,
      maxLength: 100
    }),
    Object.freeze({
      id: 'artSize',
      specKey: 'Kích thước',
      label: 'Kích thước',
      layout: 'single',
      placeholder: '80 x 120 cm',
      validator: 'textWithDigit',
      minLength: 2,
      maxLength: 80
    }),
    Object.freeze({
      id: 'artFrameCert',
      specKey: 'Tình trạng khung & Chứng nhận',
      label: 'Tình trạng khung & Chứng nhận',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'frame',
          label: 'Tình trạng khung',
          placeholder: 'Nguyên bản',
          widthRatio: 45,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        }),
        Object.freeze({
          key: 'cert',
          label: 'Chứng nhận',
          placeholder: 'kèm giấy giám định',
          widthRatio: 55,
          validator: 'text',
          minLength: 2,
          maxLength: 100
        })
      ])
    })
  ]),

  antiques: Object.freeze([
    Object.freeze({
      id: 'antiqueEraPeriod',
      specKey: 'Niên đại / Thời kỳ',
      label: 'Niên đại / Thời kỳ',
      layout: 'split',
      combineStyle: 'paren',
      parts: Object.freeze([
        Object.freeze({
          key: 'era',
          label: 'Niên đại',
          placeholder: 'Thế kỷ 19',
          widthRatio: 52,
          validator: 'text',
          minLength: 2,
          maxLength: 60
        }),
        Object.freeze({
          key: 'period',
          label: 'Thời kỳ',
          placeholder: 'Triều Nguyễn',
          widthRatio: 48,
          validator: 'text',
          minLength: 2,
          maxLength: 60
        })
      ])
    }),
    Object.freeze({
      id: 'antiqueMaterial',
      specKey: 'Chất liệu',
      label: 'Chất liệu',
      layout: 'single',
      placeholder: 'Gốm sứ men lam vẽ tay',
      validator: 'text',
      minLength: 2,
      maxLength: 100
    }),
    Object.freeze({
      id: 'antiqueDimWeight',
      specKey: 'Kích thước & Trọng lượng',
      label: 'Kích thước & Trọng lượng',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'dimensions',
          label: 'Kích thước',
          placeholder: 'Cao 42 cm',
          widthRatio: 55,
          validator: 'textWithDigit',
          minLength: 2,
          maxLength: 60
        }),
        Object.freeze({
          key: 'weight',
          label: 'Trọng lượng',
          placeholder: 'nặng 3.5 kg',
          widthRatio: 45,
          validator: 'textWithDigit',
          minLength: 2,
          maxLength: 60
        })
      ])
    }),
    Object.freeze({
      id: 'antiqueConservation',
      specKey: 'Tình trạng bảo tồn',
      label: 'Tình trạng bảo tồn',
      layout: 'single',
      placeholder: 'Nguyên vẹn 95%, chưa phục chế',
      validator: 'text',
      minLength: 2,
      maxLength: 120
    })
  ]),

  tech: Object.freeze([
    Object.freeze({
      id: 'camTypeMount',
      specKey: 'Loại máy & Ngàm',
      label: 'Loại máy & Ngàm',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'type',
          label: 'Loại máy',
          placeholder: 'Máy phim Rangefinder',
          widthRatio: 65,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        }),
        Object.freeze({
          key: 'mount',
          label: 'Ngàm',
          placeholder: 'ngàm M',
          widthRatio: 35,
          validator: 'text',
          minLength: 2,
          maxLength: 50
        })
      ])
    }),
    Object.freeze({
      id: 'camYearEdition',
      specKey: 'Năm sản xuất / Phiên bản',
      label: 'Năm sản xuất / Phiên bản',
      layout: 'split',
      combineStyle: 'paren',
      parts: Object.freeze([
        Object.freeze({
          key: 'year',
          label: 'Năm sản xuất',
          placeholder: '1992',
          widthRatio: 30,
          inputMode: 'numeric',
          validator: 'year',
          minYear: 1839
        }),
        Object.freeze({
          key: 'edition',
          label: 'Phiên bản',
          placeholder: 'Titanium Edition',
          widthRatio: 70,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        })
      ])
    }),
    Object.freeze({
      id: 'camMechanicsMeter',
      specKey: 'Tình trạng cơ & đo sáng',
      label: 'Tình trạng cơ & đo sáng',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'mechanics',
          label: 'Tình trạng cơ',
          placeholder: 'Tốc độ màn trập chuẩn',
          widthRatio: 55,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        }),
        Object.freeze({
          key: 'metering',
          label: 'Đo sáng',
          placeholder: 'đo sáng tốt',
          widthRatio: 45,
          validator: 'text',
          minLength: 2,
          maxLength: 80
        })
      ])
    }),
    Object.freeze({
      id: 'camAppearanceAccessories',
      specKey: 'Ngoại hình & Phụ kiện',
      label: 'Ngoại hình & Phụ kiện',
      layout: 'split',
      combineStyle: 'comma',
      parts: Object.freeze([
        Object.freeze({
          key: 'appearance',
          label: 'Ngoại hình',
          placeholder: 'Đẹp 98% (Mint)',
          widthRatio: 45,
          validator: 'text',
          minLength: 2,
          maxLength: 60
        }),
        Object.freeze({
          key: 'accessories',
          label: 'Phụ kiện',
          placeholder: 'kèm cáp và dây zin',
          widthRatio: 55,
          validator: 'text',
          minLength: 2,
          maxLength: 100
        })
      ])
    })
  ])
});

export function getCategorySpecSchema(categorySlug) {
  const normalized = normalizeCategorySlug(categorySlug);
  return CATEGORY_SPEC_SCHEMAS[normalized] || CATEGORY_SPEC_SCHEMAS.watches;
}

export function combineSplitSpecValues(fieldDef, leftRaw, rightRaw) {
  const left = String(leftRaw ?? '').trim();
  const right = String(rightRaw ?? '').trim();
  if (!left && !right) return '';
  if (!right) return left;
  if (!left) return right;
  if (fieldDef.combineStyle === 'paren') {
    return `${left} (${right})`;
  }
  return `${left}, ${right}`;
}

export function validateSpecSubField(partDef, rawValue, maxYear = getMaxLogicalYear()) {
  if (!partDef) return { valid: true, value: String(rawValue ?? '').trim(), message: '' };
  switch (partDef.validator) {
    case 'authorName':
      return validateAuthorName(rawValue);
    case 'year':
      return validateLogicalYear(rawValue, {
        minYear: partDef.minYear || 1000,
        maxYear,
        label: partDef.label || 'Năm'
      });
    case 'textWithDigit':
      return validateSpecText(rawValue, {
        label: partDef.label || 'Thông số',
        minLength: partDef.minLength ?? 1,
        maxLength: partDef.maxLength ?? 80,
        requireDigit: true
      });
    case 'text':
    default:
      return validateSpecText(rawValue, {
        label: partDef.label || 'Thông số',
        minLength: partDef.minLength ?? 2,
        maxLength: partDef.maxLength ?? 120,
        requireDigit: false
      });
  }
}

/**
 * Validate a single schema field (either single input or split 2-part input).
 * Returns `{ valid, value, partResults, message }`.
 */
export function validateCategorySpecField(fieldDef, rawFieldValue, maxYear = getMaxLogicalYear()) {
  if (!fieldDef) return { valid: true, value: '', partResults: {}, message: '' };

  if (fieldDef.layout !== 'split') {
    const res = validateSpecSubField(fieldDef, rawFieldValue, maxYear);
    return {
      valid: res.valid,
      value: res.value,
      partResults: {},
      message: res.message
    };
  }

  const leftPart = fieldDef.parts[0];
  const rightPart = fieldDef.parts[1];
  const objVal = (rawFieldValue && typeof rawFieldValue === 'object') ? rawFieldValue : {};
  const leftRaw = objVal[leftPart.key] ?? '';
  const rightRaw = objVal[rightPart.key] ?? '';

  const leftRes = validateSpecSubField(leftPart, leftRaw, maxYear);
  const rightRes = validateSpecSubField(rightPart, rightRaw, maxYear);
  const combined = combineSplitSpecValues(fieldDef, leftRaw, rightRaw);

  const partResults = {
    [leftPart.key]: leftRes,
    [rightPart.key]: rightRes
  };

  if (!leftRes.valid || !rightRes.valid) {
    const messages = [];
    if (!leftRes.valid) messages.push(leftRes.message);
    if (!rightRes.valid) messages.push(rightRes.message);
    return {
      valid: false,
      value: combined,
      partResults,
      message: messages.join(' ')
    };
  }

  if (fieldDef.combinedValidator === 'authorAndYear') {
    const combinedRes = validateAuthorAndYear(combined, {
      minYear: rightPart.minYear || 1000,
      maxYear
    });
    if (!combinedRes.valid) {
      return {
        valid: false,
        value: combined,
        partResults,
        message: combinedRes.message
      };
    }
    return {
      valid: true,
      value: combinedRes.formatted,
      partResults,
      message: ''
    };
  }

  return {
    valid: true,
    value: combined,
    partResults,
    message: ''
  };
}

/**
 * Validate all 4 specifications for a category and build the final `specs` dictionary.
 */
export function validateCategorySpecs(categorySlug, rawSpecValues = {}, maxYear = getMaxLogicalYear()) {
  const schema = getCategorySpecSchema(categorySlug);
  const fields = {};
  const specs = {};
  let valid = true;

  for (const fieldDef of schema) {
    const res = validateCategorySpecField(fieldDef, rawSpecValues[fieldDef.id], maxYear);
    fields[fieldDef.id] = res;
    if (!res.valid) {
      valid = false;
    }
    specs[fieldDef.specKey] = res.value;
  }

  return { valid, fields, specs, schema };
}

export const OPTIONAL_APPRAISAL_FIELDS = Object.freeze([
  Object.freeze({
    key: 'inspector',
    id: 'f-appraisal-inspector',
    label: 'Cơ quan thẩm định',
    placeholder: 'Vd: Viện Giám Định Nghệ Thuật, Geneva Horology Bureau...'
  }),
  Object.freeze({
    key: 'score',
    id: 'f-appraisal-score',
    label: 'Điểm tình trạng',
    placeholder: 'Vd: 9.8/10 (Mint Pristine)'
  }),
  Object.freeze({
    key: 'certNo',
    id: 'f-appraisal-certno',
    label: 'Số chứng thư số',
    placeholder: 'Vd: CERT-VN-2026-01'
  }),
  Object.freeze({
    key: 'provenance',
    id: 'f-appraisal-provenance',
    label: 'Lai lịch bộ sưu tập',
    placeholder: 'Vd: Bộ sưu tập tư nhân Hà Nội'
  })
]);

/**
 * Validate and sanitize optional appraisal fields.
 * Empty fields are omitted; if all 4 are empty, returns `{ valid: true, appraisal: {}, hasAny: false }`.
 */
export function validateOptionalAppraisal(rawAppraisal = {}) {
  const input = (rawAppraisal && typeof rawAppraisal === 'object') ? rawAppraisal : {};
  const fields = {};
  const appraisal = {};
  let valid = true;
  let hasAny = false;

  for (const def of OPTIONAL_APPRAISAL_FIELDS) {
    const val = String(input[def.key] ?? '').trim();
    if (!val) {
      fields[def.key] = { valid: true, value: '', message: '' };
      continue;
    }
    if (UNSAFE_SPEC_CHARS_RE.test(val)) {
      valid = false;
      fields[def.key] = {
        valid: false,
        value: val,
        message: `${def.label} không được chứa ký tự đặc biệt (< > " ' \` \\).`
      };
      continue;
    }
    if (val.length > 160) {
      valid = false;
      fields[def.key] = {
        valid: false,
        value: val,
        message: `${def.label} tối đa 160 ký tự.`
      };
      continue;
    }
    hasAny = true;
    appraisal[def.key] = val;
    fields[def.key] = { valid: true, value: val, message: '' };
  }

  return { valid, fields, appraisal, hasAny };
}
