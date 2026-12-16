/**
 * AUCTION ENGINE - PAGE ENTRY: AUCTIONS
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/auctions.css';

import { normalizeSearch, matchesRoomSearch } from '../core/room-search.js';
import { AureliaApp } from '../core/state.js';
import { showToast, showConfirmModal, getLotStatus } from '../core/utils.js';
import { normalizeCategorySlug } from '../core/categories.js';
import { sortRoomsDefault, sortRoomsEndingSoonest } from '../core/room-sort.js';
import { attachNumericNormalizeInput, normalizeLeadingZerosNumeric } from '../utils/auth-validation.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { renderLotCard, isAdminUser, updateLotCardTimers } from '../components/lot-card.js';

// Initialize standard DOM shell if elements exist
function initPageShell() {
  try { if (typeof renderHeader === 'function') renderHeader(); } catch (e) { console.error('Header init:', e); }
  try { if (typeof renderFooter === 'function') renderFooter(); } catch (e) { console.error('Footer init:', e); }
  try { if (typeof renderModals === 'function') renderModals(); } catch (e) { console.error('Modals init:', e); }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPageShell);
} else {
  initPageShell();
}


// === Page Logic ===
(function() {
    })();

// =========================================
window.handleImgError = function(img, title, cat) {
      if (!img) return;
      img.onerror = null;
      let safeTitle = (title || img.alt || 'AUCTION LOT').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      let safeCat = (cat || 'PREMIUM LOT').toUpperCase();
      let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
        '<rect width="100%" height="100%" fill="#F7F6F2"/>' +
        '<rect x="20" y="20" width="760" height="560" fill="none" stroke="#E2E0D8" stroke-width="2"/>' +
        '<text x="400" y="420" font-family="Newsreader, serif" font-size="18" font-weight="600" fill="#525866" letter-spacing="3" text-anchor="middle">' + safeCat + '</text>' +
        '<text x="400" y="460" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#111315" text-anchor="middle">' + (safeTitle.length > 40 ? safeTitle.substring(0, 37) + '...' : safeTitle) + '</text>' +
        '<text x="400" y="500" font-family="JetBrains Mono, monospace" font-size="12" fill="#868C98" text-anchor="middle">AUCTIONENGINE FINE AUCTIONS</text>' +
      '</svg>';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    };

// =========================================
(function() {
      let store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      let currentViewMode = 'grid';
      let gridBtn = document.getElementById('btn-view-grid');
      let listBtn = document.getElementById('btn-view-list');
      let container = document.getElementById('catalog-items-container');

      function setViewMode(mode) {
        currentViewMode = mode;
        if (mode === 'grid') {
          container.className = 'grid grid--cards';
          if (gridBtn) { gridBtn.style.background = 'var(--text-primary)'; gridBtn.style.color = 'var(--bg-page)'; }
          if (listBtn) { listBtn.style.background = 'transparent'; listBtn.style.color = 'var(--text-secondary)'; }
        } else {
          container.className = 'grid grid--list';
          if (listBtn) { listBtn.style.background = 'var(--text-primary)'; listBtn.style.color = 'var(--bg-page)'; }
          if (gridBtn) { gridBtn.style.background = 'transparent'; gridBtn.style.color = 'var(--text-secondary)'; }
        }
        renderCatalog();
      }

      if (gridBtn) gridBtn.addEventListener('click', function() { setViewMode('grid'); });
      if (listBtn) listBtn.addEventListener('click', function() { setViewMode('list'); });

      // Synchronize Category Pills & URL
      let catPillsBar = document.querySelector('.category-pills-bar');
      function updateCategoryPillsFade() {
        if (!catPillsBar) return;
        let maxScroll = catPillsBar.scrollWidth - catPillsBar.clientWidth;
        let atEnd = maxScroll <= 4 || catPillsBar.scrollLeft >= maxScroll - 4;
        catPillsBar.classList.toggle('is-scrolled-end', atEnd);
      }
      if (catPillsBar) {
        catPillsBar.addEventListener('scroll', updateCategoryPillsFade, { passive: true });
        window.addEventListener('resize', updateCategoryPillsFade);
      }

      function syncCatPillUI(activeCat, shouldCenterActive) {
        document.querySelectorAll('.btn-cat-pill').forEach(function(pill) {
          let isMatch = pill.getAttribute('data-cat') === activeCat;
          if (isMatch) {
            pill.style.background = 'var(--accent-navy)';
            pill.style.color = '#FFFFFF';
            pill.style.borderColor = 'var(--accent-navy)';
            pill.classList.add('active');
            if (shouldCenterActive && typeof pill.scrollIntoView === 'function') {
              try { pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
            }
          } else {
            pill.style.background = 'var(--bg-surface)';
            pill.style.color = 'var(--text-secondary)';
            pill.style.borderColor = 'var(--border-color)';
            pill.classList.remove('active');
          }
        });
        requestAnimationFrame(updateCategoryPillsFade);
      }

      let urlParams = new URLSearchParams(window.location.search);
      document.getElementById('catalog-search-input').value = urlParams.get('search') || '';
      let paramCat = urlParams.get('category');
      if (paramCat) {
        paramCat = normalizeCategorySlug(paramCat);
        document.querySelectorAll('input[name="cat"]').forEach(function(cb) {
          cb.checked = (cb.value === paramCat);
        });
        syncCatPillUI(paramCat, true);
      } else {
        syncCatPillUI('all', false);
      }

      document.querySelectorAll('.btn-cat-pill').forEach(function(pill) {
        pill.addEventListener('click', function() {
          let cat = pill.getAttribute('data-cat');
          if (cat === 'all') {
            document.querySelectorAll('input[name="cat"]').forEach(function(cb) { cb.checked = true; });
            try { history.replaceState(null, '', 'auctions.html'); } catch(e) {}
          } else {
            document.querySelectorAll('input[name="cat"]').forEach(function(cb) {
              cb.checked = (cb.value === cat);
            });
            try { history.replaceState(null, '', 'auctions.html?category=' + cat); } catch(e) {}
          }
          syncCatPillUI(cat, true);
          renderCatalog();
        });
      });

      function updateCategoryPillCounts(rooms) {
        let list = Array.isArray(rooms) ? rooms : [];
        let counts = { all: list.length };
        list.forEach(function(r) {
          if (r && r.category) {
            let slug = normalizeCategorySlug(r.category);
            counts[slug] = (counts[slug] || 0) + 1;
          }
        });
        document.querySelectorAll('.btn-cat-pill').forEach(function(pill) {
          let cat = pill.getAttribute('data-cat');
          let baseLabel = pill.getAttribute('data-label') || pill.textContent.replace(/\s*\(\d+\)\s*$/, '').trim();
          pill.setAttribute('data-label', baseLabel);
          let count = counts[cat] || 0;
          pill.textContent = baseLabel + ' (' + count + ')';
        });
        requestAnimationFrame(updateCategoryPillsFade);
      }

      function renderCatalog() {
        let rooms = (store.getRooms() || []).filter(function(r) {
          return r && r.status !== 'PENDING_APPROVAL' && r.status !== 'REJECTED';
        });
        updateCategoryPillCounts(rooms);
        let searchKeyword = normalizeSearch(document.getElementById('catalog-search-input').value);
        let checkedCats = Array.from(document.querySelectorAll('input[name="cat"]:checked')).map(function(cb) { return cb.value; });
        let checkedStatuses = Array.from(document.querySelectorAll('input[name="status"]:checked')).map(function(cb) { return cb.value; });
        let minRaw = normalizeLeadingZerosNumeric(document.getElementById('filter-price-min').value);
        let maxRaw = normalizeLeadingZerosNumeric(document.getElementById('filter-price-max').value);
        let minPrice = minRaw ? Number(minRaw) : 0;
        let maxPrice = maxRaw ? Number(maxRaw) : Infinity;
        let sortCriterion = document.getElementById('catalog-sort-select').value;

        let filtered = rooms.filter(function(r) {
          let price = r.currentPrice || r.startPrice || 0;
          if (searchKeyword && !matchesRoomSearch(r, searchKeyword)) {
            return false;
          }
          if (!checkedCats.includes(normalizeCategorySlug(r.category))) return false;
          let effStatus = (typeof getLotStatus === 'function') ? getLotStatus(r) : r.status;
          if (!checkedStatuses.includes(effStatus)) return false;
          if (price < minPrice || (maxPrice < Infinity && price > maxPrice)) return false;
          return true;
        });

        if (sortCriterion === 'priceDesc') {
          filtered.sort(function(a, b) { return (b.currentPrice || b.startPrice || 0) - (a.currentPrice || a.startPrice || 0); });
        } else if (sortCriterion === 'priceAsc') {
          filtered.sort(function(a, b) { return (a.currentPrice || a.startPrice || 0) - (b.currentPrice || b.startPrice || 0); });
        } else if (sortCriterion === 'endingSoonest') {
          filtered = sortRoomsEndingSoonest(filtered, { getLotStatus: getLotStatus });
        } else {
          filtered = sortRoomsDefault(filtered, { getLotStatus: getLotStatus });
        }

        let countEl = document.getElementById('catalog-count-display');
        if (countEl) countEl.textContent = filtered.length;

        let emptyState = document.getElementById('catalog-empty-state');
        if (filtered.length === 0) {
          container.innerHTML = '';
          if (emptyState) emptyState.style.display = 'block';
          return;
        }
        if (emptyState) emptyState.style.display = 'none';

        let watchlist = store.getWatchlist ? store.getWatchlist() : [];
        let currUser = store.getCurrentUser ? store.getCurrentUser() : null;
        let isAdmin = isAdminUser(currUser);

        container.innerHTML = filtered.map(function(room) {
          return renderLotCard(room, { store: store, watchlist: watchlist, isAdmin: isAdmin });
        }).join('');
      }

      // Live countdown loop
      setInterval(function() {
        updateLotCardTimers(store.getRooms(), store);
      }, 1000);

      // Event bindings
      let searchInput = document.getElementById('catalog-search-input');
      let debounceTimer = null;
      if (searchInput) {
        searchInput.addEventListener('input', function() {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(renderCatalog, 250);
        });
      }

      let priceMinInput = document.getElementById('filter-price-min');
      let priceMaxInput = document.getElementById('filter-price-max');
      let priceDebounce = null;
      function scheduleCatalogPriceRender() {
        clearTimeout(priceDebounce);
        priceDebounce = setTimeout(renderCatalog, 180);
      }
      if (priceMinInput) attachNumericNormalizeInput(priceMinInput, scheduleCatalogPriceRender);
      if (priceMaxInput) attachNumericNormalizeInput(priceMaxInput, scheduleCatalogPriceRender);

      let sortSelectEl = document.getElementById('catalog-sort-select');
      if (sortSelectEl) sortSelectEl.addEventListener('change', renderCatalog);

      document.querySelectorAll('input[name="cat"], input[name="status"]').forEach(function(el) {
        el.addEventListener('change', function() {
          let checkedCats = Array.from(document.querySelectorAll('input[name="cat"]:checked')).map(function(cb) { return cb.value; });
          if (checkedCats.length === 1) {
            syncCatPillUI(checkedCats[0]);
          } else if (checkedCats.length === document.querySelectorAll('input[name="cat"]').length) {
            syncCatPillUI('all');
          } else {
            syncCatPillUI('');
          }
          renderCatalog();
        });
      });

      let resetBtn = document.getElementById('btn-reset-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', function() {
          if (searchInput) searchInput.value = '';
          document.querySelectorAll('input[name="cat"], input[name="status"]').forEach(function(cb) { cb.checked = true; });
          document.getElementById('filter-price-min').value = 0;
          document.getElementById('filter-price-max').value = '';
          document.getElementById('catalog-sort-select').value = 'default';
          syncCatPillUI('all');
          try { history.replaceState(null, '', 'auctions.html'); } catch(e) {}
          renderCatalog();
        });
      }

      let clearEmptyBtn = document.getElementById('btn-clear-empty-filter');
      if (clearEmptyBtn) clearEmptyBtn.addEventListener('click', function() { resetBtn.click(); });

      // Initial Mount
      setViewMode('grid');

      // Watchlist heart toggle handler matching homepage logic
      window.toggleHeart = function(roomId, btn) {
        let user = store.getCurrentUser();
        if (!user) {
          if (window.openAuthModal) window.openAuthModal('login');
          showToast('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để lưu phiên vào danh sách theo dõi.', 'info', 3000);
          return;
        }
        let res = store.toggleWatchlist(roomId);
        if (btn) btn.classList.toggle('active', Boolean(res && res.added));
        if (typeof renderCatalog === 'function') renderCatalog();
      };
      window.handleCardHeart = window.toggleHeart;

      // Admin Quick Delete Room Handler
      window.adminQuickDeleteRoom = async function(roomId, title) {
        const label = title || roomId;
        const ok = await showConfirmModal({
          title: 'Xóa vĩnh viễn phiên đấu giá',
          message: 'Bạn có chắc chắn muốn xóa vĩnh viễn phiên đấu giá "' + label + '" khỏi hệ thống không? Hành động này không thể hoàn tác.',
          confirmText: 'Xóa vĩnh viễn',
          cancelText: 'Hủy bỏ',
          variant: 'danger'
        });
        if (!ok) return;
        if (store.deleteRoom(roomId)) {
          showToast('Đã xóa phiên', 'Đã xóa thành công phiên đấu giá "' + label + '" khỏi sàn.', 'success');
          if (typeof renderCatalog === 'function') renderCatalog();
        }
      };

      store.subscribe(function() {
        renderCatalog();
      });

    })();

// =========================================
window.toggleMobileFilters = function() {
      let bar = document.getElementById('btn-toggle-mobile-filter');
      let sidebar = document.querySelector('.filter-sidebar');
      if (bar && sidebar) {
        bar.classList.toggle('open');
        sidebar.classList.toggle('open');
      }
    };