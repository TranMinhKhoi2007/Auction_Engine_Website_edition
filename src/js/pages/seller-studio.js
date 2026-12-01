/**
 * AUCTION ENGINE - PAGE ENTRY: SELLER-STUDIO
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/seller-studio.css';

import { AureliaApp } from '../core/state.js';
import { showToast, copyTextWithFeedback } from '../core/utils.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import {
  isValidHttpImageUrl,
  validateImageFile,
  validateTitle,
  validateShortDesc,
  validateYear,
  validateOrigin,
  validateCondition,
  validateImageSource,
  validateStartPrice,
  validateStepPrice,
  validateDurationFields,
  validateTermsAgreement,
  computeSafeAuctionPricing,
  validateSellerAuctionForm
} from '../utils/seller-form-validation.js';

function initPageShell() {
  try { if (typeof renderHeader === 'function') renderHeader(); } catch (e) { console.error('Header init:', e); }
  try { if (typeof renderFooter === 'function') renderFooter(); } catch (e) { console.error('Footer init:', e); }
  try { if (typeof renderModals === 'function') renderModals(); } catch (e) { console.error('Modals init:', e); }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPageShell);
} else {
  initPageShell();
}

(function () {
  if (!AureliaApp.getCurrentUser()) {
    window.location.replace('welcome.html?redirect=seller-studio.html');
  }
})();

(function () {
  const store = window.AUCTIONENGINEApp || window.AuctionStore;
  if (!store) return;

  const DEFAULT_UPLOAD_HINT = 'Hỗ trợ JPG, PNG, WebP dưới 5MB (Tự động nén và hiển thị ngay)';
  const DEFAULT_PREVIEW_NOTE = 'Ảnh vật phẩm sẽ hiển thị tại đây';
  const BLOCKED_INT_KEYS = new Set(['-', '+', 'e', 'E', '.', ',']);

  const catMap = {
    watches: 'ĐỒNG HỒ CAO CẤP & CỔ ĐIỂN',
    hypercars: 'SIÊU XE & MÔ TÔ',
    tech: 'THIẾT BỊ CÔNG NGHỆ',
    art: 'TRANH NGHỆ THUẬT & CỔ VẬT',
    memorabilia: 'KỶ VẬT & THỜI TRANG'
  };

  // DOM References
  const form = document.getElementById('seller-consignment-form');
  const titleEl = document.getElementById('f-title');
  const shortDescEl = document.getElementById('f-short-desc');
  const centuryEl = document.getElementById('f-century');
  const originEl = document.getElementById('f-origin');
  const conditionEl = document.getElementById('f-condition');
  const categoryEl = document.getElementById('f-category');

  const imageBoxEl = document.getElementById('seller-image-box');
  const imageUrlEl = document.getElementById('f-image-url');
  const fileUploadEl = document.getElementById('f-file-upload');
  const fileStatusEl = document.getElementById('file-upload-status');

  const startBidEl = document.getElementById('f-starting-bid');
  const minIncEl = document.getElementById('f-min-increment');
  const startWordsEl = document.getElementById('start-price-words');
  const stepWordsEl = document.getElementById('step-price-words');
  const calcDepositEl = document.getElementById('calc-deposit-display');

  const durBoxEl = document.getElementById('custom-duration-box');
  const durHoursEl = document.getElementById('input-dur-hours');
  const durMinutesEl = document.getElementById('input-dur-minutes');
  const durSecondsEl = document.getElementById('input-dur-seconds');
  const durCustomBtn = document.getElementById('btn-duration-custom');
  const durLabelEl = document.getElementById('custom-dur-label');
  const selectedMinEl = document.getElementById('f-selected-minutes');
  const selectedSecEl = document.getElementById('f-selected-seconds');

  const termsCheckEl = document.getElementById('f-terms-agree');
  const termsRowEl = termsCheckEl ? termsCheckEl.closest('label') : null;
  const submitBtn = document.getElementById('btn-submit-publish');

  const previewImage = document.getElementById('preview-card-img');
  const previewNote = document.getElementById('preview-photo-note');
  const previewCategoryEl = document.getElementById('preview-card-category');
  const previewTitleEl = document.getElementById('preview-card-title');
  const previewCenturyEl = document.getElementById('preview-tag-century');
  const previewOriginEl = document.getElementById('preview-tag-origin');
  const previewPriceEl = document.getElementById('preview-card-price');
  const previewDepositEl = document.getElementById('preview-card-deposit');
  const previewDurEl = document.getElementById('preview-card-duration');

  if (!form || !titleEl) return;

  // Image Source State (mutually exclusive: Preset vs URL vs Uploaded File)
  const initialSelectedThumb = document.querySelector('.preset-img-thumb.selected');
  let selectedPresetUrl = initialSelectedThumb ? (initialSelectedThumb.getAttribute('data-url') || '') : '';
  let uploadedImageDataUrl = '';
  let uploadedFileError = '';
  let urlImageLoadStatus = 'idle'; // 'idle' | 'loading' | 'loaded' | 'error'
  let isSubmitting = false;

  const fieldConfigs = [
    { key: 'title', boxEl: titleEl, focusEl: titleEl, scrollEl: titleEl, errEl: document.getElementById('err-f-title') },
    { key: 'shortDesc', boxEl: shortDescEl, focusEl: shortDescEl, scrollEl: shortDescEl, errEl: document.getElementById('err-f-short-desc') },
    { key: 'century', boxEl: centuryEl, focusEl: centuryEl, scrollEl: centuryEl, errEl: document.getElementById('err-f-century') },
    { key: 'origin', boxEl: originEl, focusEl: originEl, scrollEl: originEl, errEl: document.getElementById('err-f-origin') },
    { key: 'condition', boxEl: conditionEl, focusEl: conditionEl, scrollEl: conditionEl, errEl: document.getElementById('err-f-condition') },
    { key: 'image', boxEl: imageBoxEl, focusEl: imageUrlEl, scrollEl: imageBoxEl, errEl: document.getElementById('err-f-image') },
    { key: 'startPrice', boxEl: startBidEl, focusEl: startBidEl, scrollEl: startBidEl, errEl: document.getElementById('err-f-starting-bid') },
    { key: 'stepPrice', boxEl: minIncEl, focusEl: minIncEl, scrollEl: minIncEl, errEl: document.getElementById('err-f-min-increment') },
    { key: 'duration', boxEl: durBoxEl, focusEl: durMinutesEl, scrollEl: durBoxEl, errEl: document.getElementById('err-f-duration') },
    { key: 'terms', boxEl: termsRowEl, focusEl: termsCheckEl, scrollEl: termsRowEl, errEl: document.getElementById('err-f-terms') }
  ];

  const fieldConfigMap = Object.fromEntries(fieldConfigs.map((cfg) => [cfg.key, cfg]));

  function applyFieldState(key, result) {
    const cfg = fieldConfigMap[key];
    if (!cfg) return;
    if (cfg.boxEl) {
      cfg.boxEl.classList.toggle('is-invalid', !result.valid);
    }
    if (cfg.focusEl) {
      if (result.valid) cfg.focusEl.removeAttribute('aria-invalid');
      else cfg.focusEl.setAttribute('aria-invalid', 'true');
    }
    if (cfg.errEl) {
      if (result.valid) {
        cfg.errEl.textContent = '';
        cfg.errEl.hidden = true;
      } else {
        cfg.errEl.textContent = result.message || 'Giá trị không hợp lệ.';
        cfg.errEl.hidden = false;
      }
    }
  }

  function getImageState() {
    return {
      selectedPresetUrl,
      imageUrlInput: imageUrlEl ? imageUrlEl.value : '',
      uploadedImageDataUrl,
      uploadedFileError,
      urlImageLoadStatus
    };
  }

  function getFormInputSnapshot() {
    return {
      title: titleEl.value,
      shortDesc: shortDescEl.value,
      century: centuryEl.value,
      origin: originEl.value,
      condition: conditionEl.value,
      imageState: getImageState(),
      startPrice: startBidEl.value,
      startBadInput: Boolean(startBidEl.validity && startBidEl.validity.badInput),
      stepPrice: minIncEl.value,
      stepBadInput: Boolean(minIncEl.validity && minIncEl.validity.badInput),
      hours: durHoursEl.value,
      minutes: durMinutesEl.value,
      seconds: durSecondsEl.value,
      durationBadInput: Boolean(
        (durHoursEl.validity && durHoursEl.validity.badInput) ||
        (durMinutesEl.validity && durMinutesEl.validity.badInput) ||
        (durSecondsEl.validity && durSecondsEl.validity.badInput)
      ),
      termsAgree: termsCheckEl.checked
    };
  }

  function validateSingleField(key) {
    const snap = getFormInputSnapshot();
    switch (key) {
      case 'title': return validateTitle(snap.title);
      case 'shortDesc': return validateShortDesc(snap.shortDesc);
      case 'century': return validateYear(snap.century);
      case 'origin': return validateOrigin(snap.origin);
      case 'condition': return validateCondition(snap.condition);
      case 'image': return validateImageSource(snap.imageState);
      case 'startPrice': return validateStartPrice(snap.startPrice, snap.startBadInput);
      case 'stepPrice': {
        const startRes = validateStartPrice(snap.startPrice, snap.startBadInput);
        return validateStepPrice(snap.stepPrice, startRes, snap.stepBadInput);
      }
      case 'duration': return validateDurationFields(snap.hours, snap.minutes, snap.seconds, snap.durationBadInput);
      case 'terms': return validateTermsAgreement(snap.termsAgree);
      default: return { valid: true, message: '' };
    }
  }

  function clearFieldErrorIfValid(key) {
    const cfg = fieldConfigMap[key];
    if (!cfg || !cfg.boxEl || !cfg.boxEl.classList.contains('is-invalid')) return;
    const res = validateSingleField(key);
    if (res.valid) {
      applyFieldState(key, res);
    }
  }

  function validateForm() {
    const result = validateSellerAuctionForm(getFormInputSnapshot());
    let firstInvalidCfg = null;

    for (const cfg of fieldConfigs) {
      const fieldResult = result.fields[cfg.key];
      applyFieldState(cfg.key, fieldResult);
      if (!fieldResult.valid && !firstInvalidCfg) {
        firstInvalidCfg = cfg;
      }
    }

    return {
      ...result,
      firstInvalidCfg
    };
  }

  function clearPresetSelection() {
    document.querySelectorAll('.preset-img-thumb').forEach((t) => t.classList.remove('selected'));
    selectedPresetUrl = '';
  }

  function resetUploadState() {
    if (fileUploadEl) fileUploadEl.value = '';
    uploadedImageDataUrl = '';
    uploadedFileError = '';
    if (fileStatusEl) fileStatusEl.textContent = DEFAULT_UPLOAD_HINT;
  }

  function resolvePreviewSrc(rawSrc) {
    if (!rawSrc) return '';
    if (/^(https?:\/\/|data:image\/|\/)/i.test(rawSrc)) return rawSrc;
    return '/' + rawSrc;
  }

  function showPreviewPlaceholder(message) {
    previewImage.removeAttribute('src');
    previewImage.hidden = true;
    previewNote.hidden = false;
    previewNote.textContent = message || DEFAULT_PREVIEW_NOTE;
  }

  function updateCardPreview() {
    const title = titleEl.value.trim() || 'Tên vật phẩm đấu giá...';
    const century = centuryEl.value.trim() || 'Chưa nhập năm';
    const origin = originEl.value.trim() || 'Chưa nhập xuất xứ';

    previewTitleEl.textContent = title;
    previewCenturyEl.textContent = century;
    previewOriginEl.textContent = origin;

    if (uploadedImageDataUrl) {
      if (previewImage.getAttribute('src') !== uploadedImageDataUrl) {
        previewImage.src = uploadedImageDataUrl;
      }
      return;
    }

    const pastedUrl = imageUrlEl.value.trim();
    if (pastedUrl) {
      if (!isValidHttpImageUrl(pastedUrl)) {
        urlImageLoadStatus = 'idle';
        showPreviewPlaceholder('Đường dẫn ảnh phải bắt đầu bằng http:// hoặc https://');
        return;
      }
      if (previewImage.getAttribute('src') !== pastedUrl) {
        urlImageLoadStatus = 'loading';
        previewImage.hidden = true;
        previewNote.hidden = false;
        previewNote.textContent = 'Đang kiểm tra và tải ảnh xem trước...';
        previewImage.src = pastedUrl;
      } else if (previewImage.complete && previewImage.naturalWidth > 0) {
        urlImageLoadStatus = 'loaded';
        previewImage.hidden = false;
        previewNote.hidden = true;
      }
      return;
    }

    urlImageLoadStatus = 'idle';
    if (selectedPresetUrl) {
      const resolvedPreset = resolvePreviewSrc(selectedPresetUrl);
      if (previewImage.getAttribute('src') !== resolvedPreset) {
        previewImage.src = resolvedPreset;
      } else if (previewImage.complete && previewImage.naturalWidth > 0) {
        previewImage.hidden = false;
        previewNote.hidden = true;
      }
      return;
    }

    showPreviewPlaceholder(DEFAULT_PREVIEW_NOTE);
  }

  previewImage.onload = () => {
    previewImage.hidden = false;
    previewNote.hidden = true;
    if (imageUrlEl.value.trim() && isValidHttpImageUrl(imageUrlEl.value.trim())) {
      urlImageLoadStatus = 'loaded';
      clearFieldErrorIfValid('image');
    }
  };

  previewImage.onerror = () => {
    previewImage.hidden = true;
    previewNote.hidden = false;
    previewNote.textContent = 'Không tải được ảnh. Hãy kiểm tra đường dẫn hoặc tải ảnh từ máy.';
    if (imageUrlEl.value.trim()) {
      urlImageLoadStatus = 'error';
    }
  };

  // 1. Preset Thumbnails Click (mutually exclusive with URL and File Upload)
  document.querySelectorAll('.preset-img-thumb').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      clearPresetSelection();
      thumb.classList.add('selected');
      selectedPresetUrl = thumb.getAttribute('data-url') || '';
      imageUrlEl.value = '';
      urlImageLoadStatus = 'idle';
      resetUploadState();
      updateCardPreview();
      applyFieldState('image', { valid: true, message: '' });
    });
  });

  // 2. Image URL Input (mutually exclusive with Presets & File Upload)
  imageUrlEl.addEventListener('input', () => {
    const raw = imageUrlEl.value.trim();
    if (raw) {
      clearPresetSelection();
      resetUploadState();
    } else {
      uploadedFileError = '';
      urlImageLoadStatus = 'idle';
    }
    updateCardPreview();
    if (isValidHttpImageUrl(raw)) {
      if (urlImageLoadStatus !== 'error') {
        clearFieldErrorIfValid('image');
      }
    } else if (selectedPresetUrl || uploadedImageDataUrl) {
      clearFieldErrorIfValid('image');
    }
  });

  imageUrlEl.addEventListener('blur', () => {
    const raw = imageUrlEl.value.trim();
    if (raw && (!isValidHttpImageUrl(raw) || urlImageLoadStatus === 'error')) {
      applyFieldState('image', validateSingleField('image'));
    }
  });

  // 3. File Upload (< 5MB and JPG/PNG/WebP, mutually exclusive with Presets & URL)
  if (fileUploadEl) {
    fileUploadEl.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      clearPresetSelection();
      imageUrlEl.value = '';
      urlImageLoadStatus = 'idle';

      const fileCheck = validateImageFile(file);
      if (!fileCheck.valid) {
        fileUploadEl.value = '';
        uploadedImageDataUrl = '';
        uploadedFileError = fileCheck.message;
        if (fileStatusEl) fileStatusEl.textContent = DEFAULT_UPLOAD_HINT;
        showPreviewPlaceholder(fileCheck.message);
        applyFieldState('image', { valid: false, message: fileCheck.message });
        return;
      }

      uploadedFileError = '';
      if (fileStatusEl) fileStatusEl.textContent = 'Đang tối ưu hóa hình ảnh...';

      const reader = new FileReader();
      reader.onload = (evt) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            const maxDim = 900;
            let w = img.width;
            let h = img.height;
            if (w > maxDim || h > maxDim) {
              if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
              else { w = Math.round((w * maxDim) / h); h = maxDim; }
            }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
            const compressed = outputMime === 'image/png'
              ? canvas.toDataURL('image/png')
              : canvas.toDataURL('image/jpeg', 0.84);
            uploadedImageDataUrl = compressed;
            if (fileStatusEl) {
              fileStatusEl.textContent = 'Đã tải ảnh: ' + file.name + ' (' + Math.round(compressed.length / 1024) + ' KB)';
            }
            updateCardPreview();
            applyFieldState('image', { valid: true, message: '' });
          } catch {
            uploadedImageDataUrl = evt.target.result;
            if (fileStatusEl) fileStatusEl.textContent = 'Đã tải ảnh: ' + file.name;
            updateCardPreview();
            applyFieldState('image', { valid: true, message: '' });
          }
        };
        img.onerror = () => {
          fileUploadEl.value = '';
          uploadedImageDataUrl = '';
          uploadedFileError = 'Tệp ảnh bị lỗi hoặc không đúng định dạng JPG, PNG, WebP.';
          if (fileStatusEl) fileStatusEl.textContent = DEFAULT_UPLOAD_HINT;
          showPreviewPlaceholder(uploadedFileError);
          applyFieldState('image', { valid: false, message: uploadedFileError });
        };
        img.src = evt.target.result;
      };
      reader.onerror = () => {
        fileUploadEl.value = '';
        uploadedImageDataUrl = '';
        uploadedFileError = 'Không thể đọc tệp ảnh từ thiết bị.';
        if (fileStatusEl) fileStatusEl.textContent = DEFAULT_UPLOAD_HINT;
        applyFieldState('image', { valid: false, message: uploadedFileError });
      };
      reader.readAsDataURL(file);
    });
  }

  // 4. Category Buttons
  document.querySelectorAll('.cat-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cat-select-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.getAttribute('data-cat');
      categoryEl.value = cat;
      previewCategoryEl.textContent = catMap[cat] || 'TÀI SẢN CAO CẤP';
    });
  });

  // 5. Duration Presets & Custom Hours/Minutes/Seconds
  function clampDurationField(el, maxValue) {
    if (!el || el.value === '') return 0;
    const raw = Number(el.value);
    if (!Number.isFinite(raw) || raw < 0) {
      el.value = '0';
      return 0;
    }
    const floored = Math.floor(raw);
    if (typeof maxValue === 'number' && floored > maxValue) {
      el.value = String(maxValue);
      return maxValue;
    }
    if (String(floored) !== el.value) {
      el.value = String(floored);
    }
    return floored;
  }

  function updateDurationDisplay(fromUserInput = false) {
    const h = clampDurationField(durHoursEl, null);
    const m = clampDurationField(durMinutesEl, 59);
    const s = clampDurationField(durSecondsEl, 59);

    const totalSec = (h * 3600) + (m * 60) + s;
    selectedSecEl.value = String(totalSec);
    selectedMinEl.value = String(totalSec / 60);

    let label = 'Tổng: ';
    if (h > 0) label += h + ' giờ ';
    if (m > 0 || (h === 0 && s === 0)) label += m + ' phút ';
    if (s > 0 || (h === 0 && m === 0)) label += (s < 10 ? '0' + s : s) + ' giây';
    durLabelEl.textContent = label.trim();

    if (previewDurEl) {
      previewDurEl.textContent = (h > 0 ? (h < 10 ? '0' + h : h) + ':' : '') + (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
    }

    if (fromUserInput) {
      document.querySelectorAll('.duration-pill-btn').forEach((b) => b.classList.remove('active'));
      if (durCustomBtn) durCustomBtn.classList.add('active');
    }

    clearFieldErrorIfValid('duration');
  }

  document.querySelectorAll('.duration-pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.duration-pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (btn.id === 'btn-duration-custom') {
        durMinutesEl.focus();
        return;
      }
      durHoursEl.value = String(parseInt(btn.getAttribute('data-h'), 10) || 0);
      durMinutesEl.value = String(parseInt(btn.getAttribute('data-m'), 10) || 0);
      durSecondsEl.value = String(parseInt(btn.getAttribute('data-s'), 10) || 0);
      updateDurationDisplay(false);
    });
  });

  [durHoursEl, durMinutesEl, durSecondsEl].forEach((el) => {
    if (!el) return;
    el.addEventListener('keydown', (e) => {
      if (BLOCKED_INT_KEYS.has(e.key)) {
        e.preventDefault();
      }
    });
    el.addEventListener('input', () => updateDurationDisplay(true));
    el.addEventListener('change', () => updateDurationDisplay(true));
    el.addEventListener('blur', () => {
      if (el.value === '') el.value = '0';
      updateDurationDisplay(false);
    });
  });

  // 6. Realtime Escrow & Preview Calculations (never NaN or negative)
  function updateCalculations() {
    const startBad = Boolean(startBidEl.validity && startBidEl.validity.badInput);
    const stepBad = Boolean(minIncEl.validity && minIncEl.validity.badInput);
    const { safeStartPrice, safeStepPrice, depositAmount } = computeSafeAuctionPricing(
      startBidEl.value,
      minIncEl.value,
      startBad,
      stepBad
    );

    startWordsEl.textContent = store.formatCurrency(safeStartPrice);
    stepWordsEl.textContent = '+' + store.formatCurrency(safeStepPrice) + ' mỗi lần nâng';
    calcDepositEl.textContent = store.formatCurrency(depositAmount);
    previewPriceEl.textContent = store.formatCurrency(safeStartPrice);
    previewDepositEl.textContent = store.formatCurrency(depositAmount);
  }

  // Real-time clear errors for inputs
  titleEl.addEventListener('input', () => { updateCardPreview(); clearFieldErrorIfValid('title'); });
  shortDescEl.addEventListener('input', () => clearFieldErrorIfValid('shortDesc'));
  centuryEl.addEventListener('input', () => { updateCardPreview(); clearFieldErrorIfValid('century'); });
  originEl.addEventListener('input', () => { updateCardPreview(); clearFieldErrorIfValid('origin'); });
  conditionEl.addEventListener('input', () => clearFieldErrorIfValid('condition'));
  startBidEl.addEventListener('input', () => {
    updateCalculations();
    clearFieldErrorIfValid('startPrice');
    clearFieldErrorIfValid('stepPrice');
  });
  minIncEl.addEventListener('input', () => {
    updateCalculations();
    clearFieldErrorIfValid('stepPrice');
  });
  termsCheckEl.addEventListener('change', () => clearFieldErrorIfValid('terms'));

  // Wait briefly if pasted http(s) URL preview is actively mid-flight on submit
  function waitForPendingPreviewImage(expectedUrl, timeoutMs = 4000) {
    return new Promise((resolve) => {
      if (previewImage.getAttribute('src') === expectedUrl && previewImage.complete) {
        resolve(previewImage.naturalWidth > 0);
        return;
      }
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        previewImage.removeEventListener('load', onLoad);
        previewImage.removeEventListener('error', onError);
        clearTimeout(timer);
        resolve(ok);
      };
      const onLoad = () => done(previewImage.naturalWidth > 0);
      const onError = () => done(false);
      const timer = setTimeout(() => done(false), timeoutMs);
      previewImage.addEventListener('load', onLoad, { once: true });
      previewImage.addEventListener('error', onError, { once: true });
    });
  }

  function showInvalidFormFeedback(firstInvalidCfg) {
    if (firstInvalidCfg) {
      const scrollTarget = firstInvalidCfg.scrollEl || firstInvalidCfg.boxEl;
      const focusTarget = firstInvalidCfg.focusEl || firstInvalidCfg.boxEl;
      if (scrollTarget && typeof scrollTarget.scrollIntoView === 'function') {
        scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (focusTarget && typeof focusTarget.focus === 'function') {
        try { focusTarget.focus({ preventScroll: true }); }
        catch { focusTarget.focus(); }
      }
    }
    showToast(
      'Thông tin chưa hợp lệ',
      'Vui lòng kiểm tra lại các thông tin bắt buộc.',
      'error',
      4500,
      'ae-seller-form-validation'
    );
  }

  // 7. Submit Form
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    let validation = validateForm();
    if (!validation.valid) {
      showInvalidFormFeedback(validation.firstInvalidCfg);
      return;
    }

    const pastedUrl = imageUrlEl.value.trim();
    if (!uploadedImageDataUrl && pastedUrl && urlImageLoadStatus === 'loading') {
      isSubmitting = true;
      const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang kiểm tra hình ảnh...';
      }
      const loadedOk = await waitForPendingPreviewImage(pastedUrl);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
      isSubmitting = false;

      urlImageLoadStatus = loadedOk ? 'loaded' : 'error';
      if (!loadedOk) {
        validation = validateForm();
        showInvalidFormFeedback(validation.firstInvalidCfg);
        return;
      }
    }

    const user = store.getCurrentUser();
    if (!user) {
      showToast(
        'Yêu cầu tài khoản',
        'Vui lòng đăng nhập hoặc tạo tài khoản để xuất bản phiên đấu giá của bạn!',
        'info'
      );
      if (window.openAuthModal) {
        window.openAuthModal('login');
      }
      return;
    }

    const catKey = categoryEl.value;
    const s = validation.sanitized;

    const result = store.createRoom({
      title: s.title,
      category: catKey,
      categoryName: catMap[catKey] || 'TÀI SẢN CAO CẤP',
      shortDesc: s.shortDesc,
      startPrice: s.startPrice,
      stepPrice: s.stepPrice,
      depositAmount: s.depositAmount,
      status: 'WAITING',
      durationMinutes: s.durationMinutes,
      durationSeconds: s.totalSeconds,
      sellerId: user.uid,
      sellerName: user.fullName,
      images: [s.imageUrl],
      specs: {
        'Năm sản xuất': s.century,
        'Xuất xứ': s.origin,
        'Tình trạng': s.condition
      }
    });

    if (result && result.success) {
      const roomPin = result.room.roomPin;
      try {
        sessionStorage.setItem('AE_HOST_ROOM_' + roomPin, 'true');
        localStorage.setItem('AE_HOST_ROOM_' + roomPin, 'true');
      } catch {
        // Storage access is optional
      }
      const targetUrl = 'live-room.html?room=' + encodeURIComponent(roomPin);
      const successModal = document.getElementById('modal-create-success');
      document.getElementById('success-room-pin-display').textContent = '#' + roomPin;
      document.getElementById('btn-goto-room-now').href = targetUrl;

      document.getElementById('btn-copy-pin-code').onclick = () => {
        copyTextWithFeedback(roomPin, 'Đã sao chép mã PIN', 'Mã PIN #' + roomPin + ' đã được lưu vào bộ nhớ tạm.');
      };

      document.getElementById('btn-copy-room-link').onclick = () => {
        const fullUrl = new URL(targetUrl, location.href).href;
        copyTextWithFeedback(fullUrl, 'Đã sao chép liên kết', 'Đã sao chép liên kết đến phòng trên máy chủ hiện tại.');
      };

      successModal.classList.add('active');
    } else {
      showToast(
        'Lỗi tạo phòng',
        (result && result.message) || 'Không thể tạo phòng đấu giá. Vui lòng thử lại!',
        'error',
        5000,
        'ae-seller-create-error'
      );
    }
  });

  // Initialize dynamic pricing and preview on load
  updateCalculations();
  updateDurationDisplay(false);
  updateCardPreview();
})();
