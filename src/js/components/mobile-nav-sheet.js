/**
 * Responsive Dropdown Selector + Bottom Sheet navigation for sidebar menus
 * Used by Dashboard (Không Gian Cá Nhân) and Admin Portal (Quản Trị).
 */

export function setMenuBadgeCount(badgeEl, count) {
  if (!badgeEl) return;
  const numeric = Number(count) || 0;
  if (numeric > 0) {
    badgeEl.textContent = String(numeric);
    badgeEl.hidden = false;
    badgeEl.classList.remove('is-zero-hidden');
  } else {
    badgeEl.textContent = '0';
    badgeEl.hidden = true;
    badgeEl.classList.add('is-zero-hidden');
  }
}

export function initMobileNavSheet({
  layoutSelector,
  sidebarSelector,
  itemSelector,
  badgeSelector,
  sheetTitle = 'Chọn mục',
  triggerHint = 'Đang xem',
}) {
  const layout = document.querySelector(layoutSelector);
  const sidebar = document.querySelector(sidebarSelector);
  if (!layout || !sidebar) {
    return { sync: () => {}, close: () => {} };
  }

  // Create mobile dropdown selector trigger right before the sidebar
  let trigger = layout.querySelector('.mobile-nav-trigger');
  if (!trigger) {
    trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'mobile-nav-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    if (sidebar.id) {
      trigger.setAttribute('aria-controls', sidebar.id);
    }
    trigger.innerHTML = `
      <span class="mobile-nav-trigger__left">
        <span class="mobile-nav-trigger__icon" aria-hidden="true"></span>
        <span class="mobile-nav-trigger__text">
          <span class="mobile-nav-trigger__hint"></span>
          <span class="mobile-nav-trigger__title-row">
            <span class="mobile-nav-trigger__label"></span>
            <span class="mobile-nav-trigger__badge" hidden></span>
          </span>
        </span>
      </span>
      <span class="mobile-nav-trigger__chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </span>
    `;
    layout.insertBefore(trigger, sidebar);
  }
  trigger.querySelector('.mobile-nav-trigger__hint').textContent = triggerHint;

  // Add bottom sheet header inside sidebar (shown only on mobile <= 900px)
  if (!sidebar.querySelector('.mobile-nav-sheet-header')) {
    const header = document.createElement('div');
    header.className = 'mobile-nav-sheet-header';
    header.innerHTML = `
      <div class="mobile-nav-sheet-handle" aria-hidden="true"></div>
      <div class="mobile-nav-sheet-title-row">
        <span class="mobile-nav-sheet-title"></span>
        <button type="button" class="mobile-nav-sheet-close" aria-label="Đóng danh sách">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    `;
    header.querySelector('.mobile-nav-sheet-title').textContent = sheetTitle;
    sidebar.prepend(header);
  }

  // Backdrop overlay in body
  let backdrop = document.querySelector(`.mobile-nav-sheet-backdrop[data-for="${sidebarSelector}"]`);
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.className = 'mobile-nav-sheet-backdrop';
    backdrop.setAttribute('data-for', sidebarSelector);
    backdrop.hidden = true;
    document.body.appendChild(backdrop);
  }

  const isMobileViewport = () => window.matchMedia('(max-width: 900px)').matches;

  function openSheet() {
    if (!isMobileViewport()) return;
    sidebar.classList.add('is-sheet-open');
    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add('is-visible'));
    trigger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('mobile-sheet-locked');
  }

  function closeSheet() {
    sidebar.classList.remove('is-sheet-open');
    backdrop.classList.remove('is-visible');
    trigger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('mobile-sheet-locked');
    setTimeout(() => {
      if (!sidebar.classList.contains('is-sheet-open')) {
        backdrop.hidden = true;
      }
    }, 220);
  }

  function syncTrigger() {
    const items = Array.from(sidebar.querySelectorAll(itemSelector));
    const activeItem = items.find((item) => item.classList.contains('active')) || items[0];
    if (!activeItem) return;

    const iconSlot = trigger.querySelector('.mobile-nav-trigger__icon');
    const labelSlot = trigger.querySelector('.mobile-nav-trigger__label');
    const badgeSlot = trigger.querySelector('.mobile-nav-trigger__badge');

    const activeSvg = activeItem.querySelector('svg');
    if (iconSlot) {
      iconSlot.innerHTML = '';
      if (activeSvg) {
        const clone = activeSvg.cloneNode(true);
        clone.removeAttribute('style');
        iconSlot.appendChild(clone);
      }
    }

    const activeTextEl = activeItem.querySelector(badgeSelector ? 'span:not(' + badgeSelector + ')' : 'span') || activeItem;
    if (labelSlot) {
      labelSlot.textContent = (activeTextEl.textContent || '').trim();
    }

    const itemBadge = badgeSelector ? activeItem.querySelector(badgeSelector) : null;
    if (badgeSlot) {
      const countVal = itemBadge ? Number(itemBadge.textContent) || 0 : 0;
      if (itemBadge && !itemBadge.hidden && countVal > 0) {
        badgeSlot.textContent = String(countVal);
        badgeSlot.hidden = false;
        badgeSlot.classList.remove('is-zero-hidden');
      } else {
        badgeSlot.textContent = '';
        badgeSlot.hidden = true;
        badgeSlot.classList.add('is-zero-hidden');
      }
    }
  }

  trigger.addEventListener('click', () => {
    if (sidebar.classList.contains('is-sheet-open')) {
      closeSheet();
    } else {
      openSheet();
    }
  });

  const closeBtn = sidebar.querySelector('.mobile-nav-sheet-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeSheet);
  }
  backdrop.addEventListener('click', closeSheet);

  sidebar.querySelectorAll(itemSelector).forEach((item) => {
    item.addEventListener('click', () => {
      syncTrigger();
      if (isMobileViewport()) {
        closeSheet();
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('is-sheet-open')) {
      closeSheet();
      trigger.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (!isMobileViewport() && sidebar.classList.contains('is-sheet-open')) {
      closeSheet();
    }
  });

  syncTrigger();
  return { sync: syncTrigger, close: closeSheet, open: openSheet };
}
