/**
 * AUCTION ENGINE - SHARED ROOM PIN LOOKUP & LAYER-1 VALIDATION
 * Validates room PINs inline before navigating to live-room.html.
 */

export function cleanRoomPin(rawPin) {
  return String(rawPin ?? '').replace(/^#/, '').trim();
}

export function findRoomByPin(rawPin, storeOverride) {
  const cleanPin = cleanRoomPin(rawPin);
  if (!cleanPin) return null;

  const store = storeOverride || (typeof window !== 'undefined' && (window.AureliaApp || window.AuctionStore || window.dbService));
  const rooms = store && typeof store.getRooms === 'function' ? store.getRooms() : [];
  const lower = cleanPin.toLowerCase();

  return (
    rooms.find((r) => {
      if (!r) return false;
      const pin = String(r.roomPin || '').trim();
      const roomId = String(r.roomId || '').trim().toLowerCase();
      const lotId = String(r.id || '').trim().toLowerCase();
      const lotNum = String(r.lotNumber || '').trim();
      return pin === cleanPin || roomId === lower || lotId === lower || lotNum === cleanPin;
    }) || null
  );
}

export function clearPinErrorState(inputEl, errorTargetEl) {
  const target = errorTargetEl || inputEl;
  if (target) {
    target.classList.remove('is-pin-invalid');
  }
  if (inputEl && inputEl !== target) {
    inputEl.classList.remove('is-pin-invalid');
  }
  if (inputEl) {
    inputEl.removeAttribute('aria-invalid');
  }
}

export function bindPinErrorReset(inputEl, errorTargetEl) {
  if (!inputEl || inputEl.dataset.pinResetBound === '1') return;
  inputEl.dataset.pinResetBound = '1';
  inputEl.addEventListener('input', () => clearPinErrorState(inputEl, errorTargetEl));
}

export function markPinInvalid({ cleanPin, inputEl, errorTargetEl, customMessage }) {
  const target = errorTargetEl || inputEl;
  bindPinErrorReset(inputEl, errorTargetEl);

  if (target) {
    target.classList.add('is-pin-invalid');
  }
  if (inputEl) {
    inputEl.setAttribute('aria-invalid', 'true');
    inputEl.focus();
    try {
      const len = inputEl.value.length;
      inputEl.setSelectionRange(len, len);
    } catch {}
  }

  if (typeof window !== 'undefined' && window.showToast) {
    const label = cleanPin ? `#${cleanPin}` : '';
    const msg =
      customMessage ||
      (label ? `Không tìm thấy mã phòng ${label}. Vui lòng kiểm tra lại.` : 'Vui lòng nhập mã PIN phòng đấu giá.');
    window.showToast('Không tìm thấy phòng', msg, 'error', 4000, 'ae-pin-not-found');
  }
}

export function submitPinWithValidation({
  rawPin,
  inputEl,
  errorTargetEl,
  submitBtn,
  loadingText = 'Đang kiểm tra...',
  checkDelayMs = 260,
  onEmpty,
  onBeforeRedirect,
  onNotFound,
} = {}) {
  const cleanPin = cleanRoomPin(rawPin);
  bindPinErrorReset(inputEl, errorTargetEl);

  if (!cleanPin) {
    if (typeof onEmpty === 'function') {
      onEmpty();
    } else {
      markPinInvalid({
        cleanPin: '',
        inputEl,
        errorTargetEl,
        customMessage: 'Vui lòng nhập mã PIN 6 chữ số để vào phòng.',
      });
    }
    return;
  }

  if (submitBtn?.dataset.checking === '1') return;

  clearPinErrorState(inputEl, errorTargetEl);

  let originalHtml = null;
  let originalDisabled = false;
  if (submitBtn) {
    originalHtml = submitBtn.innerHTML;
    originalDisabled = submitBtn.disabled;
    submitBtn.dataset.checking = '1';
    submitBtn.disabled = true;
    submitBtn.classList.add('is-checking');
    if (loadingText !== null) {
      submitBtn.textContent = loadingText;
    }
  }

  const finishChecking = () => {
    const activeBtn = (submitBtn && !submitBtn.isConnected && submitBtn.id)
      ? document.getElementById(submitBtn.id)
      : submitBtn;
    const activeInput = (inputEl && !inputEl.isConnected && inputEl.id)
      ? document.getElementById(inputEl.id)
      : inputEl;
    const activeErrorTarget = (errorTargetEl && !errorTargetEl.isConnected && errorTargetEl.id)
      ? document.getElementById(errorTargetEl.id)
      : errorTargetEl;

    if (activeBtn) {
      delete activeBtn.dataset.checking;
      activeBtn.disabled = originalDisabled;
      activeBtn.classList.remove('is-checking');
      if (originalHtml !== null) {
        activeBtn.innerHTML = originalHtml;
      }
    }

    const room = findRoomByPin(cleanPin);
    if (room) {
      clearPinErrorState(activeInput, activeErrorTarget);
      if (typeof onBeforeRedirect === 'function') onBeforeRedirect(room);
      window.location.href = 'live-room.html?room=' + encodeURIComponent(room.roomPin || room.roomId);
      return;
    }

    markPinInvalid({ cleanPin, inputEl: activeInput, errorTargetEl: activeErrorTarget });
    if (typeof onNotFound === 'function') onNotFound(cleanPin);
  };

  if (checkDelayMs > 0) {
    setTimeout(finishChecking, checkDelayMs);
  } else {
    finishChecking();
  }
}
