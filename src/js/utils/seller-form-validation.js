/**
 * Pure validation and parsing helpers for the Seller Studio auction creation form.
 */

import {
  validateCategorySpecs,
  validateOptionalAppraisal,
  validateAuthorAndYear,
  validateAuthorName,
  validateLogicalYear,
  getCategorySpecSchema,
  CATEGORY_SPEC_SCHEMAS
} from '../core/category-specs.js';

export {
  validateCategorySpecs,
  validateOptionalAppraisal,
  validateAuthorAndYear,
  validateAuthorName,
  validateLogicalYear,
  getCategorySpecSchema,
  CATEGORY_SPEC_SCHEMAS
};

export const SELLER_FORM_LIMITS = Object.freeze({
  TITLE_MIN: 5,
  TITLE_MAX: 120,
  SHORT_DESC_MIN: 20,
  YEAR_MIN: 1000,
  YEAR_MAX: 2026,
  ORIGIN_MIN: 2,
  CONDITION_MIN: 3,
  CONDITION_DEFAULT: 'Đang cập nhật',
  MAX_IMAGE_BYTES: 5 * 1024 * 1024,
  MAX_IMAGES: 5,
  MIN_START_PRICE: 100000,
  MIN_STEP_PRICE: 10000,
  MAX_STEP_RATIO: 0.5,
  MIN_DURATION_SECONDS: 60,
  MAX_DURATION_SECONDS: 86400
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp'
]);

const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|jpe|jfif|png|webp)$/i;
const STRICT_NON_NEG_INT_RE = /^\d+$/;

/**
 * Parse a strict non-negative integer string, rejecting decimals, negatives, and scientific notation.
 */
export function parseStrictInteger(rawValue) {
  if (rawValue === null || rawValue === undefined) return null;
  const trimmed = String(rawValue).trim();
  if (!STRICT_NON_NEG_INT_RE.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Validate HTTP/HTTPS image URL syntax.
 */
export function isValidHttpImageUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validate uploaded image file MIME type / extension and size limit (< 5MB).
 */
export function validateImageFile(file) {
  if (!file) {
    return { valid: false, message: 'Định dạng ảnh không hỗ trợ / Đường dẫn ảnh không hợp lệ.' };
  }
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '');
  const typeOk = type ? ALLOWED_IMAGE_MIME_TYPES.has(type) : ALLOWED_IMAGE_EXT_RE.test(name);
  const extOk = name ? ALLOWED_IMAGE_EXT_RE.test(name) : typeOk;

  if (!typeOk || !extOk) {
    return {
      valid: false,
      message: 'Định dạng ảnh không hỗ trợ (chỉ chấp nhận JPG, JPEG, PNG, WebP).'
    };
  }
  if (typeof file.size !== 'number' || file.size <= 0 || file.size >= SELLER_FORM_LIMITS.MAX_IMAGE_BYTES) {
    return {
      valid: false,
      message: 'Dung lượng ảnh phải nhỏ hơn 5MB.'
    };
  }
  return { valid: true, message: '' };
}

export function validateTitle(rawTitle) {
  const value = String(rawTitle || '').trim();
  if (value.length < SELLER_FORM_LIMITS.TITLE_MIN || value.length > SELLER_FORM_LIMITS.TITLE_MAX) {
    return { valid: false, value, message: 'Vui lòng nhập tên vật phẩm (từ 5–120 ký tự).' };
  }
  return { valid: true, value, message: '' };
}

export function validateShortDesc(rawDesc) {
  const value = String(rawDesc || '').trim();
  if (value.length < SELLER_FORM_LIMITS.SHORT_DESC_MIN) {
    return { valid: false, value, message: 'Vui lòng mô tả chi tiết hơn (tối thiểu 20 ký tự).' };
  }
  return { valid: true, value, message: '' };
}

export function validateYear(rawYear) {
  const year = parseStrictInteger(rawYear);
  if (year === null || year < SELLER_FORM_LIMITS.YEAR_MIN || year > SELLER_FORM_LIMITS.YEAR_MAX) {
    return { valid: false, value: null, message: 'Năm sản xuất không hợp lệ (1000 – 2026).' };
  }
  return { valid: true, value: String(year), message: '' };
}

export function validateOrigin(rawOrigin) {
  const value = String(rawOrigin || '').trim();
  if (value.length < SELLER_FORM_LIMITS.ORIGIN_MIN) {
    return { valid: false, value, message: 'Vui lòng nhập xuất xứ vật phẩm.' };
  }
  return { valid: true, value, message: '' };
}

export function validateCondition(rawCondition) {
  const trimmed = String(rawCondition || '').trim();
  if (!trimmed) {
    return { valid: true, value: SELLER_FORM_LIMITS.CONDITION_DEFAULT, message: '' };
  }
  if (trimmed.length < SELLER_FORM_LIMITS.CONDITION_MIN) {
    return { valid: false, value: trimmed, message: 'Vui lòng nhập tình trạng bảo quản.' };
  }
  return { valid: true, value: trimmed, message: '' };
}

/**
 * Validate whether a single image source string is a supported local asset, server media URL, HTTP(S) URL, or image data URL.
 */
export function isValidImageSourceEntry(rawSrc) {
  const src = String(rawSrc || '').trim();
  if (!src) return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(src)) return true;
  if (/^\/api\/media\/img-[a-f0-9]{16,32}$/i.test(src)) return true;
  if (/^\/?assets\/images\/[\w./-]+$/i.test(src)) return true;
  return isValidHttpImageUrl(src);
}

export function validateImageSource({
  images = null,
  selectedPresetUrl = '',
  imageUrlInput = '',
  uploadedImageDataUrl = '',
  uploadedFileError = '',
  urlImageLoadStatus = 'idle'
} = {}) {
  const preset = String(selectedPresetUrl || '').trim();
  const pastedUrl = String(imageUrlInput || '').trim();
  const uploaded = String(uploadedImageDataUrl || '').trim();

  if (uploadedFileError) {
    return { valid: false, value: '', images: [], message: uploadedFileError };
  }

  if (Array.isArray(images)) {
    const cleaned = [];
    for (const raw of images) {
      const s = String(raw || '').trim();
      if (!s) continue;
      if (!isValidImageSourceEntry(s)) {
        return { valid: false, value: '', images: [], message: 'Định dạng ảnh không hỗ trợ / Đường dẫn ảnh không hợp lệ.' };
      }
      if (!cleaned.includes(s)) cleaned.push(s);
    }

    if (pastedUrl) {
      if (!isValidHttpImageUrl(pastedUrl) || urlImageLoadStatus === 'error') {
        return { valid: false, value: '', images: cleaned, message: 'Định dạng ảnh không hỗ trợ / Đường dẫn ảnh không hợp lệ.' };
      }
      if (!cleaned.includes(pastedUrl)) {
        cleaned.push(pastedUrl);
      }
    }

    if (cleaned.length === 0) {
      return { valid: false, value: '', images: [], message: 'Vui lòng chọn hoặc tải lên ít nhất 1 hình ảnh vật phẩm.' };
    }
    if (cleaned.length > SELLER_FORM_LIMITS.MAX_IMAGES) {
      return {
        valid: false,
        value: cleaned[0],
        images: cleaned.slice(0, SELLER_FORM_LIMITS.MAX_IMAGES),
        message: `Tối đa ${SELLER_FORM_LIMITS.MAX_IMAGES} hình ảnh cho mỗi phiên đấu giá.`
      };
    }
    return { valid: true, value: cleaned[0], images: cleaned, message: '' };
  }

  if (uploaded && (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(uploaded) || /^\/api\/media\/img-[a-f0-9]{16,32}$/i.test(uploaded))) {
    return { valid: true, value: uploaded, images: [uploaded], message: '' };
  }
  if (pastedUrl) {
    if (!isValidHttpImageUrl(pastedUrl) || urlImageLoadStatus === 'error') {
      return { valid: false, value: '', images: [], message: 'Định dạng ảnh không hỗ trợ / Đường dẫn ảnh không hợp lệ.' };
    }
    return { valid: true, value: pastedUrl, images: [pastedUrl], message: '' };
  }
  if (preset) {
    return { valid: true, value: preset, images: [preset], message: '' };
  }
  return { valid: false, value: '', images: [], message: 'Định dạng ảnh không hỗ trợ / Đường dẫn ảnh không hợp lệ.' };
}

export function validateStartPrice(rawPrice, badInput = false) {
  if (badInput) {
    return { valid: false, value: 0, message: 'Giá khởi điểm tối thiểu là 100.000 ₫.' };
  }
  const parsed = parseStrictInteger(rawPrice);
  if (parsed === null || parsed < SELLER_FORM_LIMITS.MIN_START_PRICE) {
    return { valid: false, value: 0, message: 'Giá khởi điểm tối thiểu là 100.000 ₫.' };
  }
  return { valid: true, value: parsed, message: '' };
}

export function validateStepPrice(rawStep, startPriceResult, badInput = false) {
  if (badInput) {
    return {
      valid: false,
      value: 0,
      message: 'Bước giá phải từ 10.000 ₫ và không vượt quá 50% giá khởi điểm.'
    };
  }
  const parsed = parseStrictInteger(rawStep);
  if (parsed === null || parsed < SELLER_FORM_LIMITS.MIN_STEP_PRICE) {
    return {
      valid: false,
      value: 0,
      message: 'Bước giá phải từ 10.000 ₫ và không vượt quá 50% giá khởi điểm.'
    };
  }
  if (startPriceResult && startPriceResult.valid) {
    const maxAllowed = Math.floor(startPriceResult.value * SELLER_FORM_LIMITS.MAX_STEP_RATIO);
    if (parsed > maxAllowed) {
      return {
        valid: false,
        value: parsed,
        message: 'Bước giá phải từ 10.000 ₫ và không vượt quá 50% giá khởi điểm.'
      };
    }
  }
  return { valid: true, value: parsed, message: '' };
}

export function validateDurationFields(hoursRaw, minutesRaw, secondsRaw, hasBadInput = false) {
  if (hasBadInput) {
    return { valid: false, totalSeconds: 0, message: 'Thời lượng phiên tối thiểu 1 phút và tối đa 24 giờ.' };
  }
  const h = parseStrictInteger(hoursRaw === '' ? '0' : hoursRaw);
  const m = parseStrictInteger(minutesRaw === '' ? '0' : minutesRaw);
  const s = parseStrictInteger(secondsRaw === '' ? '0' : secondsRaw);

  if (h === null || m === null || s === null || h < 0 || m < 0 || m > 59 || s < 0 || s > 59) {
    return { valid: false, totalSeconds: 0, message: 'Thời lượng phiên tối thiểu 1 phút và tối đa 24 giờ.' };
  }

  const totalSeconds = (h * 3600) + (m * 60) + s;
  if (totalSeconds < SELLER_FORM_LIMITS.MIN_DURATION_SECONDS || totalSeconds > SELLER_FORM_LIMITS.MAX_DURATION_SECONDS) {
    return { valid: false, totalSeconds, message: 'Thời lượng phiên tối thiểu 1 phút và tối đa 24 giờ.' };
  }
  return { valid: true, totalSeconds, message: '' };
}

export function validateTermsAgreement(checked) {
  if (!checked) {
    return { valid: false, message: 'Vui lòng đồng ý với cam kết điều hành phiên đấu giá.' };
  }
  return { valid: true, message: '' };
}

/**
 * Compute realtime display figures for startPrice, stepPrice, and 15% deposit safely (never NaN or negative).
 */
export function computeSafeAuctionPricing(rawStartPrice, rawStepPrice, startBadInput = false, stepBadInput = false) {
  const startParsed = startBadInput ? null : parseStrictInteger(rawStartPrice);
  const stepParsed = stepBadInput ? null : parseStrictInteger(rawStepPrice);
  const safeStartPrice = startParsed !== null && startParsed >= 0 ? startParsed : 0;
  const safeStepPrice = stepParsed !== null && stepParsed >= 0 ? stepParsed : 0;
  const depositAmount = Math.round(safeStartPrice * 0.15);
  return { safeStartPrice, safeStepPrice, depositAmount };
}

/**
 * Validate the full Seller Studio payload and return per-field results + aggregate validity.
 * Supports both dynamic category specs (`input.specValues` + `input.category`) and legacy (`century`/`origin`/`condition`).
 */
export function validateSellerAuctionForm(input = {}) {
  const title = validateTitle(input.title);
  const shortDesc = validateShortDesc(input.shortDesc);
  const useDynamicSpecs = Boolean(input.specValues && typeof input.specValues === 'object');
  const categorySpecs = useDynamicSpecs
    ? validateCategorySpecs(input.category || 'watches', input.specValues)
    : null;
  const appraisalResult = validateOptionalAppraisal(input.appraisal || {});
  const century = useDynamicSpecs ? { valid: true, value: '', message: '' } : validateYear(input.century);
  const origin = useDynamicSpecs ? { valid: true, value: '', message: '' } : validateOrigin(input.origin);
  const condition = useDynamicSpecs ? { valid: true, value: '', message: '' } : validateCondition(input.condition);
  const image = validateImageSource(input.imageState || {});
  const startPrice = validateStartPrice(input.startPrice, Boolean(input.startBadInput));
  const stepPrice = validateStepPrice(input.stepPrice, startPrice, Boolean(input.stepBadInput));
  const duration = validateDurationFields(
    input.hours,
    input.minutes,
    input.seconds,
    Boolean(input.durationBadInput)
  );
  const terms = validateTermsAgreement(Boolean(input.termsAgree));

  const fields = {
    title,
    shortDesc,
    century,
    origin,
    condition,
    image,
    startPrice,
    stepPrice,
    duration,
    terms
  };

  const baseValid = Object.values(fields).every((item) => item.valid);
  const valid = baseValid && (!categorySpecs || categorySpecs.valid) && appraisalResult.valid;

  return {
    valid,
    fields,
    specFields: categorySpecs ? categorySpecs.fields : {},
    appraisalFields: appraisalResult.fields,
    sanitized: {
      title: title.value,
      shortDesc: shortDesc.value,
      century: century.value,
      origin: origin.value,
      condition: condition.value,
      specs: categorySpecs ? categorySpecs.specs : {
        'Năm sản xuất': century.value,
        'Xuất xứ': origin.value,
        'Tình trạng': condition.value
      },
      appraisal: appraisalResult.hasAny ? appraisalResult.appraisal : {},
      imageUrl: image.value,
      images: Array.isArray(image.images) && image.images.length > 0 ? image.images : (image.value ? [image.value] : []),
      startPrice: startPrice.value,
      stepPrice: stepPrice.value,
      depositAmount: Math.round(startPrice.value * 0.15),
      totalSeconds: duration.totalSeconds,
      durationMinutes: duration.totalSeconds / 60
    }
  };
}
