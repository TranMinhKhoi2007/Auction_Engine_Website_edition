const PROTECTED_PAGES = new Set(['dashboard.html', 'seller-studio.html', 'admin.html']);
const AUTH_QUERY_KEYS = ['modal', 'tab', 'redirect', 'logout'];

function getCurrentPageName() {
  return window.location.pathname.split('/').pop() || '';
}

export function getRequestedAuthDestination() {
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get('redirect');
  if (redirect && /^(?!login\.html|welcome\.html)[a-z0-9-]+\.html(?:[?#].*)?$/i.test(redirect)) {
    return redirect;
  }
  const room = params.get('room');
  const page = getCurrentPageName();
  if (!redirect && room && (page === 'welcome.html' || page === 'index.html' || page === '')) {
    return 'live-room.html?room=' + encodeURIComponent(room);
  }
  return null;
}

export function finishAuthentication() {
  const destination = getRequestedAuthDestination();
  if (destination) {
    window.location.replace(destination);
    return;
  }
  const page = getCurrentPageName();
  if (page === 'welcome.html' || page === 'login.html') {
    window.location.replace('index.html');
    return;
  }
  const url = new URL(window.location.href);
  const hadAuthParams = AUTH_QUERY_KEYS.some((key) => url.searchParams.has(key));
  if (hadAuthParams) {
    AUTH_QUERY_KEYS.forEach((key) => url.searchParams.delete(key));
    window.location.replace(url.pathname + url.search + url.hash);
  } else {
    window.location.reload();
  }
}

export function navigateAfterLogout() {
  const page = getCurrentPageName();
  if (PROTECTED_PAGES.has(page)) {
    window.location.replace('index.html');
    return;
  }
  const url = new URL(window.location.href);
  const hadAuthParams = AUTH_QUERY_KEYS.some((key) => url.searchParams.has(key));
  if (hadAuthParams) {
    AUTH_QUERY_KEYS.forEach((key) => url.searchParams.delete(key));
    window.location.replace(url.pathname + url.search + url.hash);
  } else {
    window.location.reload();
  }
}

export function performLogout() {
  window.__aeLoggingOut = true;
  const store = window.AureliaApp || window.AuctionStore || window.dbService;
  if (store && typeof store.logout === 'function') {
    store.logout();
  } else {
    localStorage.setItem('AURELIA_LOGGED_OUT', 'true');
    localStorage.setItem('AE_AUTH_LOGGED_OUT', 'true');
    localStorage.removeItem('ae_active_session_user');
    localStorage.removeItem('AURELIA_CURRENT_USER_V4');
    localStorage.removeItem('AE_V3_CURRENT_USER');
  }
  if (typeof window.closeModal === 'function') window.closeModal('modal-auth');
  if (typeof window.renderHeader === 'function') window.renderHeader();
  if (window.showToast) {
    window.showToast('Đã Đăng Xuất', 'Quý khách đã đăng xuất tài khoản an toàn.', 'info', 1500);
  }
  setTimeout(() => {
    navigateAfterLogout();
  }, 300);
}
