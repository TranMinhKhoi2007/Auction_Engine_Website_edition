import { catalogPhoto } from '../core/catalog-photo.js';
import {normalizeSearch, matchesRoomSearch} from '../core/room-search.js';
/**
 * AUCTION ENGINE - PAGE ENTRY: AUCTIONS
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/auctions.css';

import { AureliaApp } from '../core/state.js';
import { authService } from '../core/auth.js';
import { showToast, showConfirmModal, getLotStatus, maskSecureEmail, generateFallbackSVG } from '../core/utils.js';
import { formatCurrency, formatUSD, formatCountdown, formatDate } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { renderLotCard, isAdminUser, updateLotCardTimers } from '../components/lot-card.js';
import { connectMqtt, publishMqtt, setupGlobalRoomSync } from '../services/mqtt-client.js';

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
      var safeTitle = (title || img.alt || 'AUCTION LOT').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      var safeCat = (cat || 'PREMIUM LOT').toUpperCase();
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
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
      if (typeof window.renderHeader === 'function') window.renderHeader();
      if (typeof window.renderFooter === 'function') window.renderFooter();
      if (typeof window.renderModals === 'function') window.renderModals();

      var store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      var currentViewMode = 'grid';
      var gridBtn = document.getElementById('btn-view-grid');
      var listBtn = document.getElementById('btn-view-list');
      var container = document.getElementById('catalog-items-container');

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
      function syncCatPillUI(activeCat) {
        document.querySelectorAll('.btn-cat-pill').forEach(function(pill) {
          var isMatch = pill.getAttribute('data-cat') === activeCat;
          if (isMatch) {
            pill.style.background = 'var(--accent-navy)';
            pill.style.color = '#FFFFFF';
            pill.style.borderColor = 'var(--accent-navy)';
            pill.classList.add('active');
          } else {
            pill.style.background = 'var(--bg-surface)';
            pill.style.color = 'var(--text-secondary)';
            pill.style.borderColor = 'var(--border-color)';
            pill.classList.remove('active');
          }
        });
      }

      var urlParams = new URLSearchParams(window.location.search);
      document.getElementById('catalog-search-input').value = urlParams.get('search') || '';
      var paramCat = urlParams.get('category');
      if (paramCat) {
        document.querySelectorAll('input[name="cat"]').forEach(function(cb) {
          cb.checked = (cb.value === paramCat);
        });
        syncCatPillUI(paramCat);
      } else {
        syncCatPillUI('all');
      }

      document.querySelectorAll('.btn-cat-pill').forEach(function(pill) {
        pill.addEventListener('click', function() {
          var cat = pill.getAttribute('data-cat');
          if (cat === 'all') {
            document.querySelectorAll('input[name="cat"]').forEach(function(cb) { cb.checked = true; });
            try { history.replaceState(null, '', 'auctions.html'); } catch(e) {}
          } else {
            document.querySelectorAll('input[name="cat"]').forEach(function(cb) {
              cb.checked = (cb.value === cat);
            });
            try { history.replaceState(null, '', 'auctions.html?category=' + cat); } catch(e) {}
          }
          syncCatPillUI(cat);
          renderCatalog();
        });
      });

      function updateCategoryPillCounts(rooms) {
        var list = Array.isArray(rooms) ? rooms : [];
        var counts = { all: list.length };
        list.forEach(function(r) {
          if (r && r.category) {
            counts[r.category] = (counts[r.category] || 0) + 1;
          }
        });
        document.querySelectorAll('.btn-cat-pill').forEach(function(pill) {
          var cat = pill.getAttribute('data-cat');
          var baseLabel = pill.getAttribute('data-label') || pill.textContent.replace(/\s*\(\d+\)\s*$/, '').trim();
          pill.setAttribute('data-label', baseLabel);
          var count = counts[cat] || 0;
          pill.textContent = baseLabel + ' (' + count + ')';
        });
      }

      function renderCatalog() {
        var rooms = store.getRooms();
        updateCategoryPillCounts(rooms);
        var searchKeyword = normalizeSearch(document.getElementById('catalog-search-input').value);
        var checkedCats = Array.from(document.querySelectorAll('input[name="cat"]:checked')).map(function(cb) { return cb.value; });
        var checkedStatuses = Array.from(document.querySelectorAll('input[name="status"]:checked')).map(function(cb) { return cb.value; });
        var minPrice = Number(document.getElementById('filter-price-min').value) || 0;
        var maxPrice = Number(document.getElementById('filter-price-max').value) || Infinity;
        var sortCriterion = document.getElementById('catalog-sort-select').value;

        var filtered = rooms.filter(function(r) {
          var price = r.currentPrice || r.startPrice || 0;
          if (searchKeyword && !matchesRoomSearch(r, searchKeyword)) {
            return false;
          }
          if (!checkedCats.includes(r.category)) return false;
          var effStatus = (typeof getLotStatus === 'function') ? getLotStatus(r) : ((r.status === 'PENDING_APPROVAL') ? 'WAITING' : r.status);
          if (!checkedStatuses.includes(effStatus)) return false;
          if (price < minPrice || (maxPrice < Infinity && price > maxPrice)) return false;
          return true;
        });

        if (sortCriterion === 'priceDesc') {
          filtered.sort(function(a, b) { return (b.currentPrice || b.startPrice || 0) - (a.currentPrice || a.startPrice || 0); });
        } else if (sortCriterion === 'priceAsc') {
          filtered.sort(function(a, b) { return (a.currentPrice || a.startPrice || 0) - (b.currentPrice || b.startPrice || 0); });
        } else {
          filtered.sort(function(a, b) { return new Date(a.endTime || 0).getTime() - new Date(b.endTime || 0).getTime(); });
        }

        var countEl = document.getElementById('catalog-count-display');
        if (countEl) countEl.textContent = filtered.length;

        var emptyState = document.getElementById('catalog-empty-state');
        if (filtered.length === 0) {
          container.innerHTML = '';
          if (emptyState) emptyState.style.display = 'block';
          return;
        }
        if (emptyState) emptyState.style.display = 'none';

        var watchlist = store.getWatchlist ? store.getWatchlist() : [];
        var currUser = store.getCurrentUser ? store.getCurrentUser() : null;
        var isAdmin = isAdminUser(currUser);

        container.innerHTML = filtered.map(function(room) {
          return renderLotCard(room, { store: store, watchlist: watchlist, isAdmin: isAdmin });
        }).join('');
      }

      // Live countdown loop
      setInterval(function() {
        updateLotCardTimers(store.getRooms());
      }, 1000);

      // Event bindings
      var searchInput = document.getElementById('catalog-search-input');
      var debounceTimer = null;
      if (searchInput) {
        searchInput.addEventListener('input', function() {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(renderCatalog, 250);
        });
      }

      ['filter-price-min', 'filter-price-max', 'catalog-sort-select'].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener('change', renderCatalog);
      });

      document.querySelectorAll('input[name="cat"], input[name="status"]').forEach(function(el) {
        el.addEventListener('change', function() {
          var checkedCats = Array.from(document.querySelectorAll('input[name="cat"]:checked')).map(function(cb) { return cb.value; });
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

      var resetBtn = document.getElementById('btn-reset-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', function() {
          if (searchInput) searchInput.value = '';
          document.querySelectorAll('input[name="cat"], input[name="status"]').forEach(function(cb) { cb.checked = true; });
          document.getElementById('filter-price-min').value = 0;
          document.getElementById('filter-price-max').value = '';
          document.getElementById('catalog-sort-select').value = 'endingSoonest';
          syncCatPillUI('all');
          try { history.replaceState(null, '', 'auctions.html'); } catch(e) {}
          renderCatalog();
        });
      }

      var clearEmptyBtn = document.getElementById('btn-clear-empty-filter');
      if (clearEmptyBtn) clearEmptyBtn.addEventListener('click', function() { resetBtn.click(); });

      // Initial Mount
      setViewMode('grid');

      // Watchlist heart toggle handler matching homepage logic
      window.toggleHeart = function(roomId, btn) {
        var user = store.getCurrentUser();
        if (!user) {
          if (window.openAuthModal) window.openAuthModal('login');
          return;
        }
        var res = store.toggleWatchlist(roomId);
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

      window.addEventListener('aurelia:rooms-updated', function() {
        renderCatalog();
      });

      store.subscribe(function() {
        renderCatalog();
      });

    })();

// =========================================
window.toggleMobileFilters = function() {
      var bar = document.getElementById('btn-toggle-mobile-filter');
      var sidebar = document.querySelector('.filter-sidebar');
      if (bar && sidebar) {
        bar.classList.toggle('open');
        sidebar.classList.toggle('open');
      }
    };