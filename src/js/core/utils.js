/**
 * AUCTION ENGINE - CORE UTILITIES & SYSTEM HELPERS
 * Toast notifications, fallback SVG generator, status helpers, and email masking.
 */

// Global Unified Lot Status Helper
export function getLotStatus(lot) {
  if (!lot) return 'ENDED';
  const now = Date.now();
  if (lot.status === 'ENDED') return 'ENDED';
  if (lot.status === 'LIVE') {
    if (lot.endTime && now >= new Date(lot.endTime).getTime()) {
      return 'ENDED';
    }
    return 'LIVE';
  }
  if (lot.status === 'WAITING' || lot.status === 'PENDING_APPROVAL' || !lot.status) {
    return 'WAITING';
  }
  return lot.status;
}

// Fallback SVG generator for network dropouts
export function generateFallbackSVG(title, category) {
  const safeTitle = (title || 'AUCTION LOT').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeCat = (category || 'PREMIUM LOT').toUpperCase();
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
    '<rect width="100%" height="100%" fill="#F8FAFC"/>' +
    '<rect x="20" y="20" width="760" height="560" fill="none" stroke="#E2E8F0" stroke-width="2"/>' +
    '<circle cx="400" cy="250" r="90" fill="none" stroke="#0F172A" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.3"/>' +
    '<text x="400" y="420" font-family="Newsreader, serif" font-size="18" font-weight="600" fill="#64748B" letter-spacing="3" text-anchor="middle">' + safeCat + '</text>' +
    '<text x="400" y="460" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0F172A" text-anchor="middle">' + (safeTitle.length > 40 ? safeTitle.substring(0, 37) + '...' : safeTitle) + '</text>' +
    '<text x="400" y="500" font-family="JetBrains Mono, monospace" font-size="12" fill="#64748B" text-anchor="middle">AURELIA FINE AUCTIONS &bull; GENEVA</text>' +
  '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Secure Email Masking
export function maskSecureEmail(email) {
  if (!email || typeof email !== 'string') return 'u***@aurelia.ch';
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const name = parts[0];
  const domain = parts[1];
  if (name.length <= 2) {
    return name.charAt(0) + '***@' + domain;
  }
  return name.charAt(0) + '***' + name.charAt(name.length - 1) + '@' + domain;
}

// Universal Floating Toast System (Bottom-Right, Dark Glass, 2px Countdown, Optional CTA)
export function showToast(title, message, type, duration, toastIdOrOptions, actionOpt) {
  if (typeof document === 'undefined') return;
  try {
    const tType = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'info';
    let dur = Number(duration) || 4500;
    let toastId = typeof toastIdOrOptions === 'string' ? toastIdOrOptions : '';
    let action = actionOpt || (toastIdOrOptions && typeof toastIdOrOptions === 'object' ? toastIdOrOptions : null);
    if (action && action.toastId && !toastId) toastId = action.toastId;
    if (action && action.duration && !duration) dur = Number(action.duration) || dur;

    let container = document.getElementById('aurelia-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'aurelia-toast-container';
      document.body.appendChild(container);
    }

    if (toastId) {
      const prevToast = container.querySelector('[data-toast-id="' + toastId + '"]');
      if (prevToast) prevToast.remove();
    }

    let iconSvg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
    if (tType === 'success') {
      iconSvg = '<svg viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';
    } else if (tType === 'error') {
      iconSvg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
    } else if (tType === 'warning') {
      iconSvg = '<svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
    }

    const toast = document.createElement('div');
    toast.className = 'ae-toast ae-toast--' + tType;
    toast.setAttribute('role', tType === 'error' ? 'alert' : 'status');
    if (toastId) toast.setAttribute('data-toast-id', toastId);

    const iconWrap = document.createElement('div');
    iconWrap.className = 'ae-toast__icon';
    iconWrap.innerHTML = iconSvg;

    const content = document.createElement('div');
    content.className = 'ae-toast__content';
    if (title) {
      const titleEl = document.createElement('div');
      titleEl.className = 'ae-toast__title';
      titleEl.textContent = title;
      content.appendChild(titleEl);
    }
    if (message) {
      const msgEl = document.createElement('div');
      msgEl.className = 'ae-toast__message';
      msgEl.textContent = message;
      content.appendChild(msgEl);
    }

    const dismiss = () => {
      if (toast.dataset.closing) return;
      toast.dataset.closing = '1';
      toast.classList.remove('is-visible');
      toast.classList.add('is-leaving');
      setTimeout(() => { if (toast.parentElement) toast.remove(); }, 280);
    };

    if (action && action.label && typeof action.onClick === 'function') {
      const ctaBtn = document.createElement('button');
      ctaBtn.type = 'button';
      ctaBtn.className = 'ae-toast__cta';
      ctaBtn.textContent = action.label;
      ctaBtn.addEventListener('click', () => {
        dismiss();
        action.onClick();
      });
      content.appendChild(ctaBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ae-toast__close';
    closeBtn.setAttribute('aria-label', 'Đóng thông báo');
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', dismiss);

    const progress = document.createElement('div');
    progress.className = 'ae-toast__progress';
    progress.style.animationDuration = dur + 'ms';

    toast.appendChild(iconWrap);
    toast.appendChild(content);
    toast.appendChild(closeBtn);
    toast.appendChild(progress);

    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('is-visible'));
    setTimeout(dismiss, dur);
  } catch (e) {
    console.log('[Toast]', title, message);
  }
}

export function notifyWatchlistChange(title, added) {
  if (typeof window === 'undefined' || !window.showToast) return;
  const label = title || 'Phiên đấu giá';
  if (added) {
    window.showToast('Đã Lưu Vào Watchlist', 'Đã thêm "' + (label.length > 30 ? label.substring(0, 28) + '...' : label) + '" vào danh sách theo dõi.', 'success', 2500);
  } else {
    window.showToast('Đã Bỏ Theo Dõi', 'Đã gỡ vật phẩm khỏi danh sách theo dõi.', 'info', 2000);
  }
}

export function matchesRoomRecord(record, roomOrId) {
  if (!record || !roomOrId) return false;
  const rId = typeof roomOrId === 'string' ? roomOrId : String(roomOrId.roomId || '');
  const rPin = typeof roomOrId === 'string'
    ? String(roomOrId).replace(/^room-/, '')
    : String(roomOrId.roomPin || '');

  const recRoomId = String(record.roomId || '');
  const recPin = String(record.roomPin || '');

  return Boolean(
    (rId && (recRoomId === rId || recRoomId === `room-${rId.replace(/^room-/, '')}`)) ||
    (rPin && (
      recPin === rPin ||
      recRoomId === rPin ||
      recRoomId === `room-${rPin}` ||
      recRoomId.replace(/^room-/, '') === rPin
    ))
  );
}

// Window global bindings for backward compatibility
if (typeof window !== 'undefined') {
  window.getLotStatus = getLotStatus;
  window.generateFallbackSVG = generateFallbackSVG;
  window.maskSecureEmail = maskSecureEmail;
  window.showToast = showToast;
}
