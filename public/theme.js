(() => {
  const key = 'AURELIA_THEME_V4';
  function apply(value) {
    document.documentElement.dataset.theme = value === 'light' ? 'light' : 'dark';
  }
  try { apply(localStorage.getItem(key) || localStorage.getItem('AE_V3_THEME')); }
  catch { apply('dark'); }
  window.setAuctionTheme = value => {
    apply(value);
    try { localStorage.setItem(key, document.documentElement.dataset.theme); } catch {}
  };
  window.addEventListener('storage', event => {
    if (event.key === key) {
      apply(event.newValue);
      window.renderHeader?.();
    }
  });
})();
