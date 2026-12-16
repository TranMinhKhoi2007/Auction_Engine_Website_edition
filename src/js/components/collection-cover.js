const subjects = [
  ['Đồng hồ', 'patek_nautilus_profile.webp', '52% 48%', 1],
  ['Tranh nghệ thuật', 'french_oil_painting.webp', '50% 48%', 1.15],
  ['Siêu xe', 'gt3rs-weissach.webp', '56% 62%', 1]
];

const AUTOPLAY_INTERVAL_MS = 5500;
const CROSSFADE_CLEANUP_MS = 680;

for (const cover of document.querySelectorAll('[data-gallery-start]')) {
  const stage = cover.querySelector('.collection-images');
  const controls = cover.querySelector('.collection-controls');
  if (!stage || !controls) continue;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = Number(cover.dataset.galleryStart) || 0;
  if (active < 0 || active >= subjects.length) active = 0;

  let paused = motion.matches;
  let visible = true;
  let timer = null;
  let cleanupTimer = null;

  // Ensure ambient blur-fill layer exists (Direction C)
  let ambient = cover.querySelector('.collection-ambient');
  if (!ambient) {
    ambient = document.createElement('div');
    ambient.className = 'collection-ambient';
    ambient.setAttribute('aria-hidden', 'true');
    cover.prepend(ambient);
  }

  const images = subjects.map(([, file, focal, baseScale], i) => {
    if (i === active) {
      const initialImg = stage.querySelector('img.current');
      if (initialImg) {
        initialImg.style.setProperty('--focal', focal);
        initialImg.style.setProperty('--base-scale', String(baseScale || 1));
        return initialImg;
      }
    }
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.style.setProperty('--focal', focal);
    img.style.setProperty('--base-scale', String(baseScale || 1));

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
    else window.addEventListener('load', load, { once: true });
    return img;
  });

  function updateBackdrop() {
    const file = subjects[active][1];
    const smallUrl = '/assets/images/' + file.replace('.webp', '-small.webp');
    ambient.style.setProperty('--scene-image', `url("${smallUrl}")`);
  }
  updateBackdrop();

  function schedule() {
    clearTimeout(timer);
    if (!paused && visible && !document.hidden) {
      timer = setTimeout(() => {
        for (let offset = 1; offset < images.length; offset++) {
          const next = (active + offset) % images.length;
          if (images[next] && images[next].naturalWidth) {
            select(next);
            return;
          }
        }
        schedule();
      }, AUTOPLAY_INTERVAL_MS);
    }
  }

  function select(index) {
    if (index === active || !images[index] || !images[index].naturalWidth) {
      schedule();
      return;
    }

    const prevIndex = active;
    const prevImg = images[prevIndex];
    const nextImg = images[index];

    clearTimeout(cleanupTimer);
    images.forEach((img, i) => {
      if (i !== prevIndex && i !== index) {
        img.classList.remove('current', 'is-leaving', 'is-entering');
      }
    });

    active = index;
    updateBackdrop();

    if (motion.matches) {
      if (prevImg) prevImg.classList.remove('current', 'is-leaving', 'is-entering');
      nextImg.classList.remove('is-leaving', 'is-entering');
      nextImg.classList.add('current');
    } else {
      // Zero-ghosting layered dissolve: outgoing holds solid underneath (z:1) while incoming fades over (z:2)
      if (prevImg) {
        prevImg.classList.remove('current', 'is-entering');
        prevImg.classList.add('is-leaving');
      }
      nextImg.classList.remove('is-leaving', 'current');
      nextImg.classList.add('is-entering');
      void nextImg.offsetWidth;
      nextImg.classList.remove('is-entering');
      nextImg.classList.add('current');

      cleanupTimer = setTimeout(() => {
        if (prevImg) prevImg.classList.remove('is-leaving');
      }, CROSSFADE_CLEANUP_MS);
    }

    choices.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === active)));
    schedule();
  }

  const choices = subjects.map(([label], i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('aria-label', 'Xem bộ sưu tập ' + label.toLowerCase());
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
  play.onclick = () => {
    paused = !paused;
    paint();
    schedule();
  };
  controls.append(play);
  paint();

  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => {
    paused = motion.matches;
    paint();
    schedule();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(cover);
  schedule();
}
