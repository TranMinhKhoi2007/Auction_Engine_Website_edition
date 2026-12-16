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
import { CANONICAL_CATEGORY_NAMES, resolveCategoryDisplayName } from '../core/categories.js';
import { attachNumericNormalizeInput } from '../utils/auth-validation.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import {
  isValidHttpImageUrl,
  validateImageFile,
  validateTitle,
  validateShortDesc,
  validateImageSource,
  validateStartPrice,
  validateStepPrice,
  validateDurationFields,
  validateTermsAgreement,
  computeSafeAuctionPricing,
  validateSellerAuctionForm
} from '../utils/seller-form-validation.js';
import {
  getCategorySpecSchema,
  combineSplitSpecValues,
  validateSpecSubField,
  validateCategorySpecField,
  validateAuthorAndYear,
  OPTIONAL_APPRAISAL_FIELDS,
  validateOptionalAppraisal
} from '../core/category-specs.js';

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
    window.location.replace('index.html?modal=auth&redirect=seller-studio.html');
  }
})();

(function () {
  const store = window.AUCTIONENGINEApp || window.AuctionStore;
  if (!store) return;

  const DEFAULT_UPLOAD_HINT = 'Hỗ trợ JPG/JPEG, PNG, WebP dưới 5MB/ảnh (Tối đa 5 ảnh, tự động nén tối ưu)';
  const DEFAULT_PREVIEW_NOTE = 'Ảnh vật phẩm sẽ hiển thị tại đây';
  const MAX_GALLERY_IMAGES = 5;
  const BLOCKED_INT_KEYS = new Set(['-', '+', 'e', 'E', '.', ',']);

  const catMap = CANONICAL_CATEGORY_NAMES;

  // DOM References
  const form = document.getElementById('seller-consignment-form');
  const titleEl = document.getElementById('f-title');
  const shortDescEl = document.getElementById('f-short-desc');
  const categoryEl = document.getElementById('f-category');
  const dynamicSpecsContainer = document.getElementById('dynamic-specs-container');
  const dynamicSpecsCatHint = document.getElementById('dynamic-specs-cat-hint');

  const appraisalAccordionEl = document.getElementById('studio-appraisal-accordion');
  const appraisalToggleBtn = document.getElementById('btn-toggle-appraisal-accordion');
  const appraisalToggleIcon = document.getElementById('appraisal-accordion-icon');
  const appraisalPanelEl = document.getElementById('appraisal-accordion-panel');
  const appraisalFilledBadge = document.getElementById('appraisal-filled-badge');
  const appraisalInputEls = Object.fromEntries(
    OPTIONAL_APPRAISAL_FIELDS.map((def) => [def.key, document.getElementById(def.id)])
  );
  const appraisalErrEls = Object.fromEntries(
    OPTIONAL_APPRAISAL_FIELDS.map((def) => [def.key, document.getElementById('err-' + def.id)])
  );

  const imageBoxEl = document.getElementById('seller-image-box');
  const galleryListEl = document.getElementById('studio-gallery-list');
  const imageCountBadgeEl = document.getElementById('studio-image-count-badge');
  const imageUrlEl = document.getElementById('f-image-url');
  const addImageUrlBtn = document.getElementById('btn-add-image-url');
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
  const previewPhotoCountEl = document.getElementById('preview-photo-count');
  const previewCategoryEl = document.getElementById('preview-card-category');
  const previewTitleEl = document.getElementById('preview-card-title');
  const previewCenturyEl = document.getElementById('preview-tag-century');
  const previewOriginEl = document.getElementById('preview-tag-origin');
  const previewPriceEl = document.getElementById('preview-card-price');
  const previewDepositEl = document.getElementById('preview-card-deposit');
  const previewDurEl = document.getElementById('preview-card-duration');

  if (!form || !titleEl) return;

  // Multi-Image Gallery State (Up to 5 images; index 0 is cover photo)
  const initialSelectedThumb = document.querySelector('.preset-img-thumb.selected');
  const initialPresetUrl = initialSelectedThumb ? (initialSelectedThumb.getAttribute('data-url') || '') : '';
  let galleryImages = initialPresetUrl ? [initialPresetUrl] : [];
  let isDefaultPresetUntouched = galleryImages.length === 1;
  let uploadedFileError = '';
  let urlImageLoadStatus = 'idle'; // 'idle' | 'loading' | 'loaded' | 'error'
  let pendingUploadCount = 0;
  let isSubmitting = false;

  // Per-category draft storage so switching categories preserves user entries
  const specDraftsByCat = {
    watches: {},
    hypercars: {},
    tech: {},
    art: {},
    antiques: {}
  };
  let activeSpecControlMap = {};

  const fieldConfigs = [
    { key: 'title', boxEl: titleEl, focusEl: titleEl, scrollEl: titleEl, errEl: document.getElementById('err-f-title') },
    { key: 'shortDesc', boxEl: shortDescEl, focusEl: shortDescEl, scrollEl: shortDescEl, errEl: document.getElementById('err-f-short-desc') },
    { key: 'image', boxEl: imageBoxEl, focusEl: imageUrlEl, scrollEl: imageBoxEl, errEl: document.getElementById('err-f-image') },
    { key: 'startPrice', boxEl: startBidEl, focusEl: startBidEl, scrollEl: startBidEl, errEl: document.getElementById('err-f-starting-bid') },
    { key: 'stepPrice', boxEl: minIncEl, focusEl: minIncEl, scrollEl: minIncEl, errEl: document.getElementById('err-f-min-increment') },
    { key: 'duration', boxEl: durBoxEl, focusEl: durMinutesEl, scrollEl: durBoxEl, errEl: document.getElementById('err-f-duration') },
    { key: 'terms', boxEl: termsRowEl, focusEl: termsCheckEl, scrollEl: termsRowEl, errEl: document.getElementById('err-f-terms') }
  ];

  const fieldConfigMap = Object.fromEntries(fieldConfigs.map((cfg) => [cfg.key, cfg]));

  function setInputValidationUI(inputEl, errEl, result) {
    if (inputEl) {
      inputEl.classList.toggle('is-invalid', !result.valid);
      if (result.valid) inputEl.removeAttribute('aria-invalid');
      else inputEl.setAttribute('aria-invalid', 'true');
    }
    if (errEl) {
      if (result.valid) {
        errEl.textContent = '';
        errEl.hidden = true;
      } else {
        errEl.textContent = result.message || 'Giá trị không hợp lệ.';
        errEl.hidden = false;
      }
    }
  }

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

  function getActiveCategoryKey() {
    return (categoryEl && categoryEl.value) ? categoryEl.value : 'watches';
  }

  function ensureCatDraft(catKey) {
    if (!specDraftsByCat[catKey]) {
      specDraftsByCat[catKey] = {};
    }
    return specDraftsByCat[catKey];
  }

  function getAppraisalSnapshot() {
    const out = {};
    for (const def of OPTIONAL_APPRAISAL_FIELDS) {
      const el = appraisalInputEls[def.key];
      out[def.key] = el ? el.value : '';
    }
    return out;
  }

  function updateAppraisalFilledBadge() {
    if (!appraisalFilledBadge) return;
    const snap = getAppraisalSnapshot();
    const count = OPTIONAL_APPRAISAL_FIELDS.filter((def) => String(snap[def.key] || '').trim().length > 0).length;
    if (count > 0) {
      appraisalFilledBadge.textContent = `Đã điền ${count}/4`;
      appraisalFilledBadge.hidden = false;
    } else {
      appraisalFilledBadge.textContent = '';
      appraisalFilledBadge.hidden = true;
    }
  }

  function setAppraisalAccordionOpen(open) {
    if (!appraisalAccordionEl || !appraisalToggleBtn || !appraisalPanelEl) return;
    appraisalAccordionEl.classList.toggle('is-open', open);
    appraisalToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    appraisalPanelEl.hidden = !open;
    if (appraisalToggleIcon) {
      appraisalToggleIcon.textContent = open ? '−' : '+';
    }
  }

  if (appraisalToggleBtn) {
    appraisalToggleBtn.addEventListener('click', () => {
      const currentlyOpen = appraisalToggleBtn.getAttribute('aria-expanded') === 'true';
      setAppraisalAccordionOpen(!currentlyOpen);
    });
  }

  for (const def of OPTIONAL_APPRAISAL_FIELDS) {
    const el = appraisalInputEls[def.key];
    const errEl = appraisalErrEls[def.key];
    if (!el) continue;
    el.addEventListener('blur', () => {
      const check = validateOptionalAppraisal(getAppraisalSnapshot());
      setInputValidationUI(el, errEl, check.fields[def.key]);
    });
    el.addEventListener('input', () => {
      updateAppraisalFilledBadge();
      if (el.classList.contains('is-invalid')) {
        const check = validateOptionalAppraisal(getAppraisalSnapshot());
        if (check.fields[def.key].valid) {
          setInputValidationUI(el, errEl, check.fields[def.key]);
        }
      }
    });
  }

  function buildSingleSpecNode(fieldDef, catKey, draft) {
    const wrapper = document.createElement('div');
    wrapper.className = 'form-group studio-group--flush studio-spec-block';

    const inputId = 'f-spec-' + fieldDef.id;
    const errId = 'err-' + inputId;

    const label = document.createElement('label');
    label.className = 'form-label form-label--required studio-label studio-label--semi';
    label.setAttribute('for', inputId);
    label.append(document.createTextNode(fieldDef.label + ' '));
    const star = document.createElement('span');
    star.className = 'req-star';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '*';
    label.append(star, document.createTextNode(':'));

    const input = document.createElement('input');
    input.type = 'text';
    input.id = inputId;
    input.name = 'spec_' + fieldDef.id;
    input.className = 'form-control studio-input--compact';
    input.placeholder = fieldDef.placeholder;
    if (fieldDef.inputMode) {
      input.setAttribute('inputmode', fieldDef.inputMode);
    }
    input.value = typeof draft[fieldDef.id] === 'string' ? draft[fieldDef.id] : '';

    const errEl = document.createElement('div');
    errEl.className = 'field-error-msg';
    errEl.id = errId;
    errEl.setAttribute('role', 'alert');
    errEl.hidden = true;

    // Validate on blur (never silently mutate user's text)
    input.addEventListener('blur', () => {
      draft[fieldDef.id] = input.value;
      const res = validateCategorySpecField(fieldDef, input.value);
      setInputValidationUI(input, errEl, res);
    });

    // On input: save draft + update preview; only clear an existing error once valid
    input.addEventListener('input', () => {
      draft[fieldDef.id] = input.value;
      updateCardPreview();
      if (input.classList.contains('is-invalid')) {
        const res = validateCategorySpecField(fieldDef, input.value);
        if (res.valid) {
          setInputValidationUI(input, errEl, res);
        }
      }
    });

    activeSpecControlMap[fieldDef.id] = {
      layout: 'single',
      fieldDef,
      inputEl: input,
      errEl
    };

    wrapper.append(label, input, errEl);
    return wrapper;
  }

  function buildSplitSpecNode(fieldDef, catKey, draft) {
    const wrapper = document.createElement('div');
    wrapper.className = 'form-group studio-group--flush studio-spec-block';

    if (!draft[fieldDef.id] || typeof draft[fieldDef.id] !== 'object') {
      draft[fieldDef.id] = {};
    }
    const fieldDraft = draft[fieldDef.id];

    const label = document.createElement('label');
    label.className = 'form-label form-label--required studio-label studio-label--semi';
    label.append(document.createTextNode(fieldDef.label + ' '));
    const star = document.createElement('span');
    star.className = 'req-star';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '*';
    label.append(star, document.createTextNode(':'));

    const splitRow = document.createElement('div');
    splitRow.className = 'spec-split-row';

    const rowErrEl = document.createElement('div');
    rowErrEl.className = 'field-error-msg';
    rowErrEl.id = 'err-f-spec-' + fieldDef.id;
    rowErrEl.setAttribute('role', 'alert');
    rowErrEl.hidden = true;

    const partControls = {};

    const syncCombinedError = () => {
      if (fieldDef.combinedValidator !== 'authorAndYear') return;
      const leftKey = fieldDef.parts[0].key;
      const rightKey = fieldDef.parts[1].key;
      const leftVal = String(fieldDraft[leftKey] ?? '').trim();
      const rightVal = String(fieldDraft[rightKey] ?? '').trim();
      if (!leftVal || !rightVal) {
        rowErrEl.textContent = '';
        rowErrEl.hidden = true;
        return;
      }
      const leftOk = validateSpecSubField(fieldDef.parts[0], leftVal).valid;
      const rightOk = validateSpecSubField(fieldDef.parts[1], rightVal).valid;
      if (!leftOk || !rightOk) {
        rowErrEl.textContent = '';
        rowErrEl.hidden = true;
        return;
      }
      const combined = combineSplitSpecValues(fieldDef, leftVal, rightVal);
      const combRes = validateAuthorAndYear(combined, { minYear: fieldDef.parts[1].minYear || 1000 });
      if (combRes.valid) {
        rowErrEl.textContent = '';
        rowErrEl.hidden = true;
      } else {
        rowErrEl.textContent = combRes.message;
        rowErrEl.hidden = false;
      }
    };

    for (const part of fieldDef.parts) {
      const partWrap = document.createElement('div');
      partWrap.className = 'spec-split-part spec-part--' + part.widthRatio;

      const inputId = 'f-spec-' + fieldDef.id + '-' + part.key;
      const errId = 'err-' + inputId;

      const subLabel = document.createElement('label');
      subLabel.className = 'spec-sub-label';
      subLabel.setAttribute('for', inputId);
      subLabel.textContent = part.label;

      const input = document.createElement('input');
      input.type = 'text';
      input.id = inputId;
      input.name = 'spec_' + fieldDef.id + '_' + part.key;
      input.className = 'form-control studio-input--compact';
      input.placeholder = part.placeholder;
      if (part.inputMode) {
        input.setAttribute('inputmode', part.inputMode);
      }
      input.value = typeof fieldDraft[part.key] === 'string' ? fieldDraft[part.key] : '';

      const errEl = document.createElement('div');
      errEl.className = 'field-error-msg';
      errEl.id = errId;
      errEl.setAttribute('role', 'alert');
      errEl.hidden = true;

      // Validate ONLY this sub-input on blur (never mutate user's input string)
      input.addEventListener('blur', () => {
        fieldDraft[part.key] = input.value;
        const partRes = validateSpecSubField(part, input.value);
        setInputValidationUI(input, errEl, partRes);
        syncCombinedError();
      });

      // On input: preserve raw text, update preview, only clear error if fixed
      input.addEventListener('input', () => {
        fieldDraft[part.key] = input.value;
        updateCardPreview();
        if (input.classList.contains('is-invalid')) {
          const partRes = validateSpecSubField(part, input.value);
          if (partRes.valid) {
            setInputValidationUI(input, errEl, partRes);
          }
        }
        if (!rowErrEl.hidden) {
          syncCombinedError();
        }
      });

      partControls[part.key] = { inputEl: input, errEl, part };
      partWrap.append(subLabel, input, errEl);
      splitRow.append(partWrap);
    }

    activeSpecControlMap[fieldDef.id] = {
      layout: 'split',
      fieldDef,
      parts: partControls,
      rowErrEl
    };

    wrapper.append(label, splitRow, rowErrEl);
    return wrapper;
  }

  function renderDynamicSpecs(catKey) {
    if (!dynamicSpecsContainer) return;
    const schema = getCategorySpecSchema(catKey);
    const draft = ensureCatDraft(catKey);
    activeSpecControlMap = {};
    dynamicSpecsContainer.innerHTML = '';

    if (dynamicSpecsCatHint) {
      dynamicSpecsCatHint.textContent = resolveCategoryDisplayName(
        catKey,
        catMap[catKey],
        store.getCategories ? store.getCategories() : []
      );
    }

    let i = 0;
    while (i < schema.length) {
      const current = schema[i];
      const next = schema[i + 1];
      if (current.layout === 'single' && next && next.layout === 'single') {
        const pairRow = document.createElement('div');
        pairRow.className = 'studio-specs-pair-row';
        pairRow.append(
          buildSingleSpecNode(current, catKey, draft),
          buildSingleSpecNode(next, catKey, draft)
        );
        dynamicSpecsContainer.append(pairRow);
        i += 2;
      } else if (current.layout === 'split') {
        dynamicSpecsContainer.append(buildSplitSpecNode(current, catKey, draft));
        i += 1;
      } else {
        dynamicSpecsContainer.append(buildSingleSpecNode(current, catKey, draft));
        i += 1;
      }
    }
  }

  function getImageState() {
    return {
      images: galleryImages.slice(),
      imageUrlInput: imageUrlEl ? imageUrlEl.value : '',
      uploadedFileError,
      urlImageLoadStatus
    };
  }

  function getFormInputSnapshot() {
    const catKey = getActiveCategoryKey();
    const draft = ensureCatDraft(catKey);
    return {
      category: catKey,
      title: titleEl.value,
      shortDesc: shortDescEl.value,
      specValues: draft,
      appraisal: getAppraisalSnapshot(),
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
    const snap = getFormInputSnapshot();
    const result = validateSellerAuctionForm(snap);
    let firstInvalidCfg = null;

    const recordInvalid = (cfg) => {
      if (!firstInvalidCfg) {
        firstInvalidCfg = cfg;
      }
    };

    // 1. Top fields: title, shortDesc
    for (const key of ['title', 'shortDesc']) {
      const cfg = fieldConfigMap[key];
      const fieldResult = result.fields[key];
      applyFieldState(key, fieldResult);
      if (!fieldResult.valid) recordInvalid(cfg);
    }

    // 2. Dynamic category specs (in schema order)
    const schema = getCategorySpecSchema(snap.category);
    for (const fieldDef of schema) {
      const ctrl = activeSpecControlMap[fieldDef.id];
      const specRes = result.specFields[fieldDef.id];
      if (!ctrl || !specRes) continue;

      if (ctrl.layout === 'single') {
        setInputValidationUI(ctrl.inputEl, ctrl.errEl, specRes);
        if (!specRes.valid) {
          recordInvalid({ boxEl: ctrl.inputEl, focusEl: ctrl.inputEl, scrollEl: ctrl.inputEl });
        }
      } else {
        let partFailed = false;
        for (const part of fieldDef.parts) {
          const pCtrl = ctrl.parts[part.key];
          const pRes = specRes.partResults && specRes.partResults[part.key]
            ? specRes.partResults[part.key]
            : { valid: true, message: '' };
          setInputValidationUI(pCtrl.inputEl, pCtrl.errEl, pRes);
          if (!pRes.valid) {
            partFailed = true;
            recordInvalid({ boxEl: pCtrl.inputEl, focusEl: pCtrl.inputEl, scrollEl: pCtrl.inputEl });
          }
        }
        if (!specRes.valid && !partFailed && ctrl.rowErrEl) {
          ctrl.rowErrEl.textContent = specRes.message;
          ctrl.rowErrEl.hidden = false;
          const firstPartInput = ctrl.parts[fieldDef.parts[0].key].inputEl;
          recordInvalid({ boxEl: firstPartInput, focusEl: firstPartInput, scrollEl: firstPartInput });
        } else if (ctrl.rowErrEl) {
          ctrl.rowErrEl.textContent = '';
          ctrl.rowErrEl.hidden = true;
        }
      }
    }

    // 3. Remaining fields: image, startPrice, stepPrice, duration
    for (const key of ['image', 'startPrice', 'stepPrice', 'duration']) {
      const cfg = fieldConfigMap[key];
      const fieldResult = result.fields[key];
      applyFieldState(key, fieldResult);
      if (!fieldResult.valid) recordInvalid(cfg);
    }

    // 4. Optional Appraisal Accordion (only invalid if user entered illegal characters / >160 chars)
    for (const def of OPTIONAL_APPRAISAL_FIELDS) {
      const el = appraisalInputEls[def.key];
      const errEl = appraisalErrEls[def.key];
      const aRes = result.appraisalFields[def.key];
      if (!el || !aRes) continue;
      setInputValidationUI(el, errEl, aRes);
      if (!aRes.valid) {
        setAppraisalAccordionOpen(true);
        recordInvalid({ boxEl: el, focusEl: el, scrollEl: el });
      }
    }

    // 5. Terms checkbox
    const termsCfg = fieldConfigMap.terms;
    applyFieldState('terms', result.fields.terms);
    if (!result.fields.terms.valid) recordInvalid(termsCfg);

    return {
      ...result,
      firstInvalidCfg
    };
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

  function syncPresetHighlights() {
    document.querySelectorAll('.preset-img-thumb').forEach((thumb) => {
      const url = thumb.getAttribute('data-url') || '';
      thumb.classList.toggle('selected', galleryImages.includes(url));
    });
  }

  function renderGalleryList() {
    if (imageCountBadgeEl) {
      imageCountBadgeEl.textContent = `${galleryImages.length} / ${MAX_GALLERY_IMAGES} ảnh`;
      imageCountBadgeEl.classList.toggle('is-full', galleryImages.length >= MAX_GALLERY_IMAGES);
    }
    if (previewPhotoCountEl) {
      previewPhotoCountEl.hidden = galleryImages.length <= 1;
      previewPhotoCountEl.textContent = `${galleryImages.length} ảnh`;
    }
    syncPresetHighlights();
    if (!galleryListEl) return;

    galleryListEl.replaceChildren();

    galleryImages.forEach((src, index) => {
      const item = document.createElement('div');
      item.className = 'studio-gallery-item' + (index === 0 ? ' is-cover' : '');

      const img = document.createElement('img');
      img.src = resolvePreviewSrc(src);
      img.alt = index === 0 ? 'Ảnh bìa vật phẩm' : `Ảnh vật phẩm ${index + 1}`;
      img.loading = 'lazy';
      item.appendChild(img);

      if (index === 0) {
        const badge = document.createElement('span');
        badge.className = 'studio-gallery-cover-badge';
        badge.textContent = 'Ảnh bìa';
        item.appendChild(badge);
      } else {
        const setCoverBtn = document.createElement('button');
        setCoverBtn.type = 'button';
        setCoverBtn.className = 'studio-gallery-setcover-btn';
        setCoverBtn.textContent = 'Đặt làm bìa';
        setCoverBtn.addEventListener('click', () => {
          isDefaultPresetUntouched = false;
          const [picked] = galleryImages.splice(index, 1);
          galleryImages.unshift(picked);
          renderGalleryList();
          updateCardPreview();
        });
        item.appendChild(setCoverBtn);
      }

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'studio-gallery-remove-btn';
      removeBtn.setAttribute('aria-label', `Xóa ảnh ${index + 1}`);
      removeBtn.title = 'Xóa ảnh này';
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        isDefaultPresetUntouched = false;
        galleryImages.splice(index, 1);
        uploadedFileError = '';
        renderGalleryList();
        updateCardPreview();
        if (galleryImages.length === 0 && fileStatusEl) {
          fileStatusEl.textContent = DEFAULT_UPLOAD_HINT;
        }
        applyFieldState('image', validateSingleField('image'));
      });
      item.appendChild(removeBtn);

      galleryListEl.appendChild(item);
    });

    if (galleryImages.length < MAX_GALLERY_IMAGES) {
      const addSlot = document.createElement('button');
      addSlot.type = 'button';
      addSlot.className = 'studio-gallery-add-slot';
      addSlot.setAttribute('aria-label', 'Thêm ảnh từ máy tính');
      addSlot.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>' +
        '<span>Thêm ảnh</span>';
      addSlot.addEventListener('click', () => {
        if (fileUploadEl) fileUploadEl.click();
      });
      galleryListEl.appendChild(addSlot);
    }
  }

  function getPreviewSpecSummary() {
    const catKey = getActiveCategoryKey();
    const schema = getCategorySpecSchema(catKey);
    const draft = ensureCatDraft(catKey);
    const values = [];

    for (const fieldDef of schema) {
      let val = '';
      if (fieldDef.layout === 'split') {
        const obj = draft[fieldDef.id] || {};
        val = combineSplitSpecValues(fieldDef, obj[fieldDef.parts[0].key], obj[fieldDef.parts[1].key]);
      } else {
        val = String(draft[fieldDef.id] || '').trim();
      }
      if (val) values.push(val);
      if (values.length >= 2) break;
    }

    const fallback0 = schema[0]
      ? (schema[0].layout === 'split'
        ? combineSplitSpecValues(schema[0], schema[0].parts[0].placeholder, schema[0].parts[1].placeholder)
        : schema[0].placeholder)
      : 'Thông số 1';
    const fallback1 = schema[1]
      ? (schema[1].layout === 'split'
        ? combineSplitSpecValues(schema[1], schema[1].parts[0].placeholder, schema[1].parts[1].placeholder)
        : schema[1].placeholder)
      : 'Thông số 2';

    return [values[0] || fallback0, values[1] || fallback1];
  }

  function updateCardPreview() {
    const title = titleEl.value.trim() || 'Tên vật phẩm đấu giá...';
    const [tag1, tag2] = getPreviewSpecSummary();

    previewTitleEl.textContent = title;
    previewCenturyEl.textContent = tag1;
    previewOriginEl.textContent = tag2;

    if (galleryImages.length > 0) {
      const coverSrc = resolvePreviewSrc(galleryImages[0]);
      if (previewImage.getAttribute('src') !== coverSrc) {
        previewImage.src = coverSrc;
      } else if (previewImage.complete && previewImage.naturalWidth > 0) {
        previewImage.hidden = false;
        previewNote.hidden = true;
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
    showPreviewPlaceholder(DEFAULT_PREVIEW_NOTE);
  }

  previewImage.onload = () => {
    previewImage.hidden = false;
    previewNote.hidden = true;
    if (galleryImages.length === 0 && imageUrlEl.value.trim() && isValidHttpImageUrl(imageUrlEl.value.trim())) {
      urlImageLoadStatus = 'loaded';
      clearFieldErrorIfValid('image');
    }
  };

  previewImage.onerror = () => {
    previewImage.hidden = true;
    previewNote.hidden = false;
    previewNote.textContent = 'Không tải được ảnh. Hãy kiểm tra đường dẫn hoặc tải ảnh từ máy.';
    if (galleryImages.length === 0 && imageUrlEl.value.trim()) {
      urlImageLoadStatus = 'error';
    }
  };

  function preloadExternalImage(url, timeoutMs = 4500) {
    return new Promise((resolve) => {
      const probe = new Image();
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      probe.onload = () => done(probe.naturalWidth > 0);
      probe.onerror = () => done(false);
      probe.src = url;
    });
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            const maxDim = 1200;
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

            let dataUrl = canvas.toDataURL('image/webp', 0.82);
            let mime = 'image/webp';
            if (!dataUrl.startsWith('data:image/webp')) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.82);
              mime = 'image/jpeg';
            }

            if (typeof canvas.toBlob === 'function') {
              canvas.toBlob((blob) => {
                if (blob && blob.size > 0) {
                  resolve({ blob, dataUrl, mime: blob.type || mime, bytes: blob.size });
                } else {
                  resolve({ blob: null, dataUrl, mime, bytes: Math.round((dataUrl.length * 3) / 4) });
                }
              }, mime, 0.82);
            } else {
              resolve({ blob: null, dataUrl, mime, bytes: Math.round((dataUrl.length * 3) / 4) });
            }
          } catch {
            const fallbackUrl = String(evt.target.result || '');
            resolve({ blob: null, dataUrl: fallbackUrl, mime: file.type || 'image/jpeg', bytes: file.size || 0 });
          }
        };
        img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không đúng định dạng JPG, PNG, WebP.'));
        img.src = evt.target.result;
      };
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ thiết bị.'));
      reader.readAsDataURL(file);
    });
  }

  async function handleIncomingFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) return;

    const replacingDefaultPreset = isDefaultPresetUntouched && galleryImages.length === 1;
    const effectiveExistingCount = replacingDefaultPreset ? 0 : galleryImages.length;
    const remainingSlots = MAX_GALLERY_IMAGES - effectiveExistingCount;
    if (remainingSlots <= 0) {
      showToast('Đã đạt giới hạn ảnh', `Mỗi phiên chỉ cho phép tối đa ${MAX_GALLERY_IMAGES} hình ảnh.`, 'warning', 3200);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      showToast('Giới hạn 5 ảnh', `Chỉ thêm ${remainingSlots} ảnh đầu tiên (tối đa ${MAX_GALLERY_IMAGES} ảnh/phiên).`, 'info', 3500);
    }

    uploadedFileError = '';
    pendingUploadCount++;
    if (fileStatusEl) fileStatusEl.textContent = `Đang nén và tải lên ${toProcess.length} ảnh...`;

    let addedCount = 0;
    let totalSavedKb = 0;
    let lastErrorMsg = '';
    let lastErrorIsServer = false;
    let clearedDefault = false;

    try {
      for (const file of toProcess) {
        const fileCheck = validateImageFile(file);
        if (!fileCheck.valid) {
          lastErrorMsg = fileCheck.message;
          lastErrorIsServer = false;
          continue;
        }
        try {
          const compressed = await compressImageFile(file);
          let finalUrl = compressed.dataUrl;
          if (typeof store.uploadMedia === 'function') {
            try {
              const uploaded = await store.uploadMedia(compressed.blob || compressed.dataUrl);
              if (uploaded && uploaded.url) {
                finalUrl = uploaded.url;
              }
            } catch (uploadErr) {
              // If dev server wasn't restarted yet (404 on /api/media), gracefully fall back to compressed WebP DataURL
              if (uploadErr && uploadErr.status === 404) {
                finalUrl = compressed.dataUrl;
              } else {
                lastErrorIsServer = true;
                throw uploadErr;
              }
            }
          }
          if (replacingDefaultPreset && !clearedDefault) {
            galleryImages = [];
            isDefaultPresetUntouched = false;
            clearedDefault = true;
          }
          if (!galleryImages.includes(finalUrl) && galleryImages.length < MAX_GALLERY_IMAGES) {
            galleryImages.push(finalUrl);
            addedCount++;
            totalSavedKb += Math.max(1, Math.round((compressed.bytes || 0) / 1024));
          }
        } catch (err) {
          lastErrorMsg = (err && err.message) || 'Không thể xử lý tệp ảnh.';
        }
      }
    } finally {
      pendingUploadCount = Math.max(0, pendingUploadCount - 1);
      if (fileUploadEl) fileUploadEl.value = '';
    }

    renderGalleryList();
    updateCardPreview();

    if (addedCount > 0) {
      uploadedFileError = '';
      if (fileStatusEl) {
        fileStatusEl.textContent = `Đã thêm ${addedCount} ảnh (~${totalSavedKb} KB sau nén) · Hiện có ${galleryImages.length}/${MAX_GALLERY_IMAGES} ảnh`;
      }
      applyFieldState('image', validateSingleField('image'));
      if (lastErrorMsg) {
        showToast('Một số ảnh chưa được thêm', lastErrorMsg, 'warning', 3800);
      }
    } else if (lastErrorMsg) {
      uploadedFileError = galleryImages.length === 0 ? lastErrorMsg : '';
      if (fileStatusEl) fileStatusEl.textContent = DEFAULT_UPLOAD_HINT;
      applyFieldState('image', { valid: galleryImages.length > 0, message: lastErrorMsg });
      showToast(lastErrorIsServer ? 'Không thể tải ảnh lên' : 'Ảnh không hợp lệ', lastErrorMsg, 'error', 4500);
    }
  }

  async function addImageFromUrlInput() {
    const raw = imageUrlEl ? imageUrlEl.value.trim() : '';
    if (!raw) {
      if (imageUrlEl) imageUrlEl.focus();
      return;
    }
    if (!isValidHttpImageUrl(raw)) {
      urlImageLoadStatus = 'error';
      applyFieldState('image', { valid: false, message: 'Đường dẫn ảnh phải bắt đầu bằng http:// hoặc https://.' });
      return;
    }
    if (isDefaultPresetUntouched && galleryImages.length === 1) {
      galleryImages = [];
      isDefaultPresetUntouched = false;
    }
    if (galleryImages.includes(raw)) {
      imageUrlEl.value = '';
      urlImageLoadStatus = 'idle';
      showToast('Ảnh đã tồn tại', 'Đường dẫn ảnh này đã có trong danh sách.', 'info', 2600);
      return;
    }
    if (galleryImages.length >= MAX_GALLERY_IMAGES) {
      showToast('Đã đạt giới hạn ảnh', `Mỗi phiên chỉ cho phép tối đa ${MAX_GALLERY_IMAGES} hình ảnh.`, 'warning', 3200);
      return;
    }

    urlImageLoadStatus = 'loading';
    if (addImageUrlBtn) {
      addImageUrlBtn.disabled = true;
      addImageUrlBtn.textContent = 'Đang kiểm tra...';
    }
    const ok = await preloadExternalImage(raw);
    if (addImageUrlBtn) {
      addImageUrlBtn.disabled = false;
      addImageUrlBtn.textContent = '+ Thêm URL';
    }

    if (!ok) {
      urlImageLoadStatus = 'error';
      applyFieldState('image', { valid: false, message: 'Không tải được ảnh từ đường dẫn này. Vui lòng kiểm tra lại URL.' });
      return;
    }

    urlImageLoadStatus = 'idle';
    uploadedFileError = '';
    galleryImages.push(raw);
    imageUrlEl.value = '';
    renderGalleryList();
    updateCardPreview();
    applyFieldState('image', validateSingleField('image'));
  }

  // 1. Preset Thumbnails Click (Toggle add / remove in gallery up to 5)
  document.querySelectorAll('.preset-img-thumb').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      const url = thumb.getAttribute('data-url') || '';
      if (!url) return;
      isDefaultPresetUntouched = false;
      uploadedFileError = '';

      const existingIdx = galleryImages.indexOf(url);
      if (existingIdx !== -1) {
        galleryImages.splice(existingIdx, 1);
      } else {
        if (galleryImages.length >= MAX_GALLERY_IMAGES) {
          showToast('Đã đạt giới hạn ảnh', `Tối đa ${MAX_GALLERY_IMAGES} ảnh cho mỗi phiên. Hãy xóa bớt ảnh nếu muốn thêm.`, 'warning', 3200);
          return;
        }
        galleryImages.push(url);
      }
      renderGalleryList();
      updateCardPreview();
      applyFieldState('image', validateSingleField('image'));
    });
  });

  // 2. Image URL Input & "+ Thêm URL" button
  if (addImageUrlBtn) {
    addImageUrlBtn.addEventListener('click', () => {
      addImageFromUrlInput();
    });
  }

  if (imageUrlEl) {
    imageUrlEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addImageFromUrlInput();
      }
    });
    imageUrlEl.addEventListener('input', () => {
      const raw = imageUrlEl.value.trim();
      if (!raw) {
        urlImageLoadStatus = 'idle';
        clearFieldErrorIfValid('image');
      } else if (isValidHttpImageUrl(raw)) {
        urlImageLoadStatus = 'idle';
        clearFieldErrorIfValid('image');
      }
      updateCardPreview();
    });
    imageUrlEl.addEventListener('blur', () => {
      const raw = imageUrlEl.value.trim();
      if (raw && (!isValidHttpImageUrl(raw) || urlImageLoadStatus === 'error')) {
        applyFieldState('image', validateSingleField('image'));
      }
    });
  }

  // 3. Multi-File Upload & Drag-and-Drop (< 5MB each, JPG/PNG/WebP, max 5 total)
  if (fileUploadEl) {
    fileUploadEl.addEventListener('change', (e) => {
      handleIncomingFiles(e.target.files);
    });
  }

  if (imageBoxEl) {
    ['dragenter', 'dragover'].forEach((evtName) => {
      imageBoxEl.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        imageBoxEl.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evtName) => {
      imageBoxEl.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        imageBoxEl.classList.remove('is-dragover');
      });
    });
    imageBoxEl.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length > 0) {
        handleIncomingFiles(dt.files);
      }
    });
  }

  // 4. Category Buttons
  document.querySelectorAll('.cat-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cat-select-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.getAttribute('data-cat');
      categoryEl.value = cat;
      previewCategoryEl.textContent = resolveCategoryDisplayName(cat, catMap[cat], store.getCategories ? store.getCategories() : []);
      renderDynamicSpecs(cat);
      updateCardPreview();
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

  // Real-time clear errors for inputs (validation errors for title/shortDesc show on blur & submit)
  titleEl.addEventListener('input', () => { updateCardPreview(); clearFieldErrorIfValid('title'); });
  titleEl.addEventListener('blur', () => {
    if (titleEl.value.trim()) applyFieldState('title', validateSingleField('title'));
  });
  shortDescEl.addEventListener('input', () => clearFieldErrorIfValid('shortDesc'));
  shortDescEl.addEventListener('blur', () => {
    if (shortDescEl.value.trim()) applyFieldState('shortDesc', validateSingleField('shortDesc'));
  });
  attachNumericNormalizeInput(startBidEl, () => {
    updateCalculations();
    clearFieldErrorIfValid('startPrice');
    clearFieldErrorIfValid('stepPrice');
  });
  attachNumericNormalizeInput(minIncEl, () => {
    updateCalculations();
    clearFieldErrorIfValid('stepPrice');
  });
  termsCheckEl.addEventListener('change', () => clearFieldErrorIfValid('terms'));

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

    if (pendingUploadCount > 0) {
      showToast('Đang tải hình ảnh', 'Vui lòng đợi quá trình tối ưu và tải ảnh lên hoàn tất.', 'info', 2600);
      return;
    }

    const pastedUrl = imageUrlEl ? imageUrlEl.value.trim() : '';
    if (pastedUrl && isValidHttpImageUrl(pastedUrl)) {
      isSubmitting = true;
      const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang kiểm tra hình ảnh...';
      }
      const loadedOk = await preloadExternalImage(pastedUrl);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
      isSubmitting = false;

      if (!loadedOk) {
        urlImageLoadStatus = 'error';
        const validationFail = validateForm();
        showInvalidFormFeedback(validationFail.firstInvalidCfg);
        return;
      }
      urlImageLoadStatus = 'loaded';
      if (isDefaultPresetUntouched && galleryImages.length === 1) {
        galleryImages = [];
        isDefaultPresetUntouched = false;
      }
      if (!galleryImages.includes(pastedUrl) && galleryImages.length < MAX_GALLERY_IMAGES) {
        galleryImages.push(pastedUrl);
      }
      imageUrlEl.value = '';
      urlImageLoadStatus = 'idle';
      renderGalleryList();
      updateCardPreview();
    }

    let validation = validateForm();
    if (!validation.valid) {
      showInvalidFormFeedback(validation.firstInvalidCfg);
      return;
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
      categoryName: resolveCategoryDisplayName(catKey, catMap[catKey], store.getCategories ? store.getCategories() : []),
      shortDesc: s.shortDesc,
      startPrice: s.startPrice,
      stepPrice: s.stepPrice,
      depositAmount: s.depositAmount,
      durationMinutes: s.durationMinutes,
      durationSeconds: s.totalSeconds,
      sellerId: user.uid,
      sellerName: user.fullName,
      images: s.images && s.images.length > 0 ? s.images : [s.imageUrl],
      specs: s.specs,
      appraisal: s.appraisal
    });

    if (result && result.success) {
      const roomPin = result.room.roomPin;
      const isPendingApproval = result.room.status === 'PENDING_APPROVAL';
      try {
        sessionStorage.setItem('AE_HOST_ROOM_' + roomPin, 'true');
        localStorage.setItem('AE_HOST_ROOM_' + roomPin, 'true');
      } catch {
        // Storage access is optional
      }
      const targetUrl = 'live-room.html?room=' + encodeURIComponent(roomPin);
      const successModal = document.getElementById('modal-create-success');
      const successTitle = successModal ? successModal.querySelector('.studio-success-title') : null;
      const successDesc = successModal ? successModal.querySelector('.studio-success-desc') : null;
      if (successTitle) {
        successTitle.textContent = isPendingApproval ? 'Đã Gửi Phiên Chờ Duyệt!' : 'Phát Hành Phiên Thành Công!';
      }
      if (successDesc) {
        successDesc.textContent = isPendingApproval
          ? 'Phiên đấu giá đã được gửi tới Quản trị viên để thẩm định. Sau khi được duyệt sang trạng thái Chờ mở, phiên sẽ hiển thị công khai và nút Bắt đầu phiên sẽ được mở khóa.'
          : 'Phiên đấu giá đã được tạo ở trạng thái Phòng chờ (Chờ mở). Bạn có thể chia sẻ Mã PIN bên dưới hoặc vào phòng ngay để bắt đầu phiên.';
      }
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

  // Initialize dynamic category specs, gallery, pricing and preview on load
  renderDynamicSpecs(getActiveCategoryKey());
  updateAppraisalFilledBadge();
  renderGalleryList();
  updateCalculations();
  updateDurationDisplay(false);
  updateCardPreview();
})();
