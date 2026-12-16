/**
 * AUCTION ENGINE - DIALOG ACCESSIBILITY & LIFECYCLE MANAGER
 * Manages open dialog stack, focus restoration, Tab/Escape key trap, and URL modal params.
 */

const openDialogs = [];
const dialogLaunchers = new WeakMap();
let initialized = false;

function dialogControls(dialog) {
  return [...dialog.querySelectorAll('input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), a[href], [tabindex="0"]')]
    .filter(control => control.getClientRects().length);
}

export function setupDialogManager() {
  if (initialized) return;
  initialized = true;

  let clickedLauncher;
  document.addEventListener('click', event => {
    clickedLauncher = event.target.closest?.('button, a[href], [role="button"]');
    setTimeout(() => { clickedLauncher = null; }, 0);
  }, true);

  window.openModal = function(id) {
    const dialog = document.getElementById(id);
    if (!dialog || openDialogs.includes(dialog)) return;
    dialogLaunchers.set(dialog, clickedLauncher?.isConnected ? clickedLauncher : document.activeElement);
    openDialogs.push(dialog);
    dialog.setAttribute('aria-hidden', 'false');
    dialog.setAttribute('aria-modal', 'true');
    dialog.classList.add('modal--active');
    document.body.style.overflow = 'hidden';
    dialog.tabIndex = -1;
    (dialogControls(dialog)[0] || dialog).focus({ preventScroll: true });
  };

  window.closeModal = function(id) {
    const dialog = document.getElementById(id);
    if (!dialog) return;
    const index = openDialogs.indexOf(dialog);
    const wasTop = index >= 0 && index === openDialogs.length - 1;
    if (index >= 0) openDialogs.splice(index, 1);
    dialog.classList.remove('modal--active');
    dialog.dispatchEvent(new CustomEvent('modal:closed'));
    if (wasTop) {
      const launcher = dialogLaunchers.get(dialog);
      const top = openDialogs.at(-1);
      if (launcher?.isConnected && (!top || top.contains(launcher))) launcher.focus({ preventScroll: true });
      else top?.focus();
    }
    dialog.setAttribute('aria-hidden', 'true');
    if (!openDialogs.length) document.body.style.overflow = '';
  };

  document.addEventListener('keydown', event => {
    const dialog = openDialogs.at(-1);
    if (!dialog) return;
    if (event.key === 'Escape') window.closeModal(dialog.id);
    if (event.key !== 'Tab') return;
    const controls = dialogControls(dialog);
    const first = controls[0];
    const last = controls.at(-1);
    if (
      !first ||
      !dialog.contains(document.activeElement) ||
      (event.shiftKey ? document.activeElement === first : document.activeElement === last)
    ) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });
}

export function checkUrlModalParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const m = params.get('modal');
    const tab = params.get('tab');
    const redirect = params.get('redirect') || '';
    const store = window.AureliaApp || window.AuctionStore;
    const isLoggedIn = Boolean(store && typeof store.getCurrentUser === 'function' && store.getCurrentUser());

    const bindAuthModalUrlCleanup = () => {
      const authModal = document.getElementById('modal-auth');
      if (!authModal || authModal.dataset.urlCleanupBound) return;
      authModal.dataset.urlCleanupBound = '1';
      authModal.addEventListener('modal:closed', () => {
        try {
          const activeStore = window.AureliaApp || window.AuctionStore;
          if (activeStore && typeof activeStore.getCurrentUser === 'function' && activeStore.getCurrentUser()) return;
          const url = new URL(window.location.href);
          let changed = false;
          ['modal', 'tab', 'redirect', 'logout'].forEach((key) => {
            if (url.searchParams.has(key)) {
              url.searchParams.delete(key);
              changed = true;
            }
          });
          if (changed) {
            window.history.replaceState(null, '', url.pathname + url.search + url.hash);
          }
        } catch {}
      });
    };

    const showRedirectHintToast = () => {
      if (!redirect || typeof window.showToast !== 'function') return;
      if (redirect.startsWith('seller-studio.html')) {
        window.showToast('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để đăng bán tài sản lên sàn.', 'info', 3500);
      } else if (redirect.startsWith('dashboard.html')) {
        window.showToast('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để truy cập Không Gian Cá Nhân.', 'info', 3500);
      } else if (redirect.startsWith('admin.html')) {
        window.showToast('Khu vực quản trị', 'Vui lòng đăng nhập tài khoản Quản trị viên để tiếp tục.', 'info', 3500);
      }
    };

    if (m === 'auth' || m === 'login' || m === 'forgot') {
      if (isLoggedIn && m !== 'forgot') return;
      const targetTab = m === 'forgot' ? 'forgot' : (tab === 'register' || tab === 'forgot' ? tab : 'login');
      bindAuthModalUrlCleanup();
      setTimeout(() => {
        window.openAuthModal(targetTab);
        showRedirectHintToast();
      }, 280);
    } else if (!m && !isLoggedIn && (tab === 'login' || tab === 'register')) {
      bindAuthModalUrlCleanup();
      setTimeout(() => {
        window.openAuthModal(tab);
        showRedirectHintToast();
      }, 280);
    } else if (m === 'pin') {
      setTimeout(() => window.openEnterPinModal(), 300);
    } else if (m === 'wallet') {
      setTimeout(() => window.openWalletModal(), 300);
    } else if (m === 'notif') {
      setTimeout(() => window.openNotificationsModal(), 300);
    } else if (m === 'watchlist') {
      setTimeout(() => window.openWatchlistModal(), 300);
    }
  } catch (e) {}
}

export function initDialogLifecycle(renderModals) {
  const bootstrap = () => {
    if (!document.getElementById('modal-enter-pin')) renderModals();
    checkUrlModalParams();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
}
