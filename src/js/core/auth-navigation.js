export function getRequestedAuthDestination() {
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get('redirect');
  if (redirect && /^(?!login\.html|welcome\.html)[a-z0-9-]+\.html(?:[?#].*)?$/i.test(redirect)) {
    return redirect;
  }
  const room = params.get('room');
  if (!redirect && room && window.location.pathname.endsWith('/welcome.html')) {
    return 'live-room.html?room=' + encodeURIComponent(room);
  }
  return null;
}

export function finishAuthentication() {
  const page = window.location.pathname.split('/').pop();
  if (page === 'welcome.html' || page === 'login.html') {
    window.location.replace(getRequestedAuthDestination() || 'index.html');
  } else {
    window.location.reload();
  }
}
