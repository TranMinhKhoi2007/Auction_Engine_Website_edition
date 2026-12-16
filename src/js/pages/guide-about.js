/**
 * AUCTION ENGINE - PAGE ENTRY: GUIDE-ABOUT
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/guide-about.css';

import '../core/state.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';

function initPageShell() {
  try { if (typeof renderHeader === 'function') renderHeader(); } catch (e) { console.error('Header init:', e); }
  try { if (typeof renderFooter === 'function') renderFooter(); } catch (e) { console.error('Footer init:', e); }
  try { if (typeof renderModals === 'function') renderModals(); } catch (e) { console.error('Modals init:', e); }
}

function initFaqAccordion() {
  document.querySelectorAll('.faq-question').forEach((btn) => {
    const item = btn.closest('.faq-item');
    if (!item) return;
    btn.setAttribute('aria-expanded', String(item.classList.contains('open')));
    btn.addEventListener('click', () => {
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });
}

function initTocScrollSpy() {
  const sections = Array.from(document.querySelectorAll('.guide-section[id]'));
  const tocLinks = Array.from(document.querySelectorAll('[data-toc-link]'));
  if (!sections.length || !tocLinks.length) return;

  const setActive = (id) => {
    tocLinks.forEach((link) => {
      const match = link.getAttribute('data-toc-link') === id;
      link.classList.toggle('is-active', match);
      if (match) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const syncActiveFromScroll = () => {
    const threshold = window.innerWidth <= 640 ? 112 : 156;
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
    if (nearBottom) {
      setActive(sections[sections.length - 1].id);
      return;
    }

    let currentId = sections[0].id;
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= threshold) {
        currentId = sec.id;
      } else {
        break;
      }
    }
    setActive(currentId);
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      syncActiveFromScroll();
      ticking = false;
    });
  };

  const initialHash = window.location.hash.replace(/^#/, '');
  if (initialHash && sections.some((s) => s.id === initialHash)) {
    setActive(initialHash);
  } else {
    syncActiveFromScroll();
  }

  tocLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const targetId = link.getAttribute('data-toc-link');
      if (targetId) setActive(targetId);
    });
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('hashchange', () => {
    const hashId = window.location.hash.replace(/^#/, '');
    if (hashId && sections.some((s) => s.id === hashId)) {
      setActive(hashId);
    } else {
      syncActiveFromScroll();
    }
  });
}

function bootGuidePage() {
  initPageShell();
  initFaqAccordion();
  initTocScrollSpy();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGuidePage);
} else {
  bootGuidePage();
}
