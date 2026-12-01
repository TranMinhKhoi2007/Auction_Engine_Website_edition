const subjects = [
  ['Đồng hồ', 'patek_nautilus_profile.webp'],
  ['Hội họa', 'french_oil_painting.webp'],
  ['Xe sưu tầm', 'gt3rs-weissach.webp']
];

for (const cover of document.querySelectorAll('[data-gallery-start]')) {
  const stage = cover.querySelector('.collection-images');
  const controls = cover.querySelector('.collection-controls');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = Number(cover.dataset.galleryStart);
  let paused = motion.matches;
  let visible = true;
  let timer;
  const images = subjects.map(([, file], i) => {
    if (i === active) return stage.querySelector("img.current");
    const img = new Image();
    img.alt = '';
    const picture = document.createElement('picture');
    const small = document.createElement('source');
    small.media = '(max-width: 760px)';
    picture.append(small, img);
    stage.append(picture);
    const load = () => {
      const url = '/assets/images/' + file;
      small.srcset = url.replace('.webp', '-small.webp');
      img.src = url;
    };
    if (document.readyState === 'complete') load();
    else window.addEventListener('load', load, {once:true});
    return img;
  });
  function updateBackdrop() {
    stage.style.setProperty('--scene-image', 'url("' + (images[active].currentSrc || images[active].src).replace(/(-small)?\.webp$/, "-small.webp") + '")');
  }
  updateBackdrop();
  function schedule() {
    clearTimeout(timer);
    if (!paused && visible && !document.hidden) {
      timer = setTimeout(() => {
        for (let offset = 1; offset < images.length; offset++) {
          const next = (active + offset) % images.length;
          if (images[next].naturalWidth) {
            select(next);
            return;
          }
        }
        schedule();
      }, 4000);
    }
  }
  function select(index) {
    if (images[index].naturalWidth) {
      active = index;
      updateBackdrop();
      images.forEach((img, i) => img.classList.toggle('current', i === active));
      choices.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === active)));
    }
    schedule();
  }
  const choices = subjects.map(([label], i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('aria-label', 'Xem ảnh ' + label.toLowerCase());
    btn.setAttribute('aria-pressed', String(i === active));
    btn.onclick = () => select(i);
    controls.append(btn);
    return btn;
  });
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'collection-play';
  function paint() {
    play.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="3.5" height="16" rx="1"></rect><rect x="14.5" y="4" width="3.5" height="16" rx="1"></rect></svg>';
    play.title = paused ? 'Phát chuyển ảnh' : 'Tạm dừng chuyển ảnh';
    play.setAttribute('aria-label', play.title);
    cover.classList.toggle('is-paused', paused);
  }
  play.onclick = () => { paused = !paused; paint(); schedule(); };
  controls.append(play);
  paint();
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => { paused = motion.matches; paint(); schedule(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(cover);
  schedule();
}
