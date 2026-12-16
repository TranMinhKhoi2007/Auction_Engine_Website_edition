/**
 * AUCTION ENGINE - LEGACY WELCOME ROUTE COMPATIBILITY REDIRECT
 * Preserves legacy bookmarks and shared links (?room=, ?redirect=, ?tab=)
 * while unifying the entire Guest & Member experience on index.html and live-room.html.
 */

export function resolveWelcomeRedirectTarget(search = '') {
  try {
    const params = new URLSearchParams(search || '');
    const room = params.get('room');
    if (room) {
      return 'live-room.html?room=' + encodeURIComponent(room);
    }

    const redirect = params.get('redirect');
    const tab = params.get('tab');
    const modal = params.get('modal');
    const nextParams = new URLSearchParams();

    if (redirect && /^(?!login\.html|welcome\.html)[a-z0-9-]+\.html(?:[?#].*)?$/i.test(redirect)) {
      nextParams.set('modal', 'auth');
      nextParams.set('redirect', redirect);
    }

    if (modal === 'forgot' || tab === 'forgot') {
      nextParams.set('modal', 'forgot');
    } else if (tab === 'register' || tab === 'login') {
      nextParams.set('modal', 'auth');
      nextParams.set('tab', tab);
    } else if (modal === 'auth' || modal === 'login') {
      nextParams.set('modal', 'auth');
    }

    const qs = nextParams.toString();
    return qs ? 'index.html?' + qs : 'index.html';
  } catch {
    return 'index.html';
  }
}

if (typeof window !== 'undefined' && window.location) {
  const target = resolveWelcomeRedirectTarget(window.location.search);
  window.location.replace(target);
}
