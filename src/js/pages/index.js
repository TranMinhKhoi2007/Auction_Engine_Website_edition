import { catalogPhoto } from '../core/catalog-photo.js';
/**
 * AUCTION ENGINE - PAGE ENTRY: INDEX
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/index.css';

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

      if (!AureliaApp.getCurrentUser()) {
        var search = window.location.search || '';
        window.location.replace('welcome.html' + search);
      }
    })();

// =========================================
(function () {
      var store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      // =======================================================================
      // MULTI-TIER FILTERING & SEARCH LOGIC
      // =======================================================================
      window.applyHomeFilters = function() {
        var searchVal = (document.getElementById('home-search-input').value || '').toLowerCase().trim();
        var priceVal = document.getElementById('filter-price-range').value;
        var catVal = document.getElementById('filter-category').value;
        var statusVal = document.getElementById('filter-status').value;
        var sortVal = document.getElementById('filter-sort').value;

        var allRooms = store.getRooms();

        var filtered = allRooms.filter(function(r) {
          // Exclude rejected rooms from public home grid
          if (r.status === 'REJECTED') return false;

          // 1. Search text
          if (searchVal) {
            var matchText = (r.title + ' ' + (r.roomPin || '') + ' ' + (r.categoryName || '') + ' ' + (r.shortDesc || '')).toLowerCase();
            if (matchText.indexOf(searchVal) === -1) return false;
          }

          // 2. Price filter
          var price = r.currentPrice || r.startPrice || 0;
          if (priceVal === 'under500m' && price >= 500000000) return false;
          if (priceVal === '500m-2b' && (price < 500000000 || price > 2000000000)) return false;
          if (priceVal === 'above2b' && price <= 2000000000) return false;

          // 3. Category
          if (catVal !== 'all' && r.category !== catVal) return false;

          // 4. Status
          if (statusVal !== 'all') {
            var effSt = (typeof getLotStatus === 'function') ? getLotStatus(r) : r.status;
          if (statusVal === 'LIVE' && effSt !== 'LIVE') return false;
          if (statusVal === 'WAITING' && effSt !== 'WAITING') return false;
          if (statusVal === 'ENDED' && effSt !== 'ENDED') return false;
            if (statusVal === 'WAITING' && r.status !== 'WAITING' && r.status !== 'PENDING_APPROVAL') return false;
            if (statusVal === 'ENDED' && r.status !== 'ENDED') return false;
          }

          return true;
        });

        // Sort
        if (sortVal === 'price-asc') {
          filtered.sort(function(a, b) { return (a.currentPrice || a.startPrice) - (b.currentPrice || b.startPrice); });
        } else if (sortVal === 'price-desc') {
          filtered.sort(function(a, b) { return (b.currentPrice || b.startPrice) - (a.currentPrice || a.startPrice); });
        } else if (sortVal === 'popular') {
          filtered.sort(function(a, b) { return (b.participantsCount || 0) - (a.participantsCount || 0); });
        }

        renderFilteredGrid(filtered);
        updateHomeCategoryCounts(allRooms);
      };

      function updateHomeCategoryCounts(allRooms) {
        var rooms = Array.isArray(allRooms) ? allRooms : (store.getRooms() || []);
        var counts = {};
        rooms.forEach(function(r) {
          if (r && r.status !== 'REJECTED' && r.category) {
            counts[r.category] = (counts[r.category] || 0) + 1;
          }
        });
        document.querySelectorAll('[data-cat-count]').forEach(function(el) {
          var cat = el.getAttribute('data-cat-count');
          el.textContent = (counts[cat] || 0) + ' Phiên';
        });
      }

      window.resetHomeFilters = function() {
        document.getElementById('home-search-input').value = '';
        document.getElementById('filter-price-range').value = 'all';
        document.getElementById('filter-category').value = 'all';
        document.getElementById('filter-status').value = 'all';
        document.getElementById('filter-sort').value = 'default';
        window.applyHomeFilters();
      };

      function renderFilteredGrid(rooms) {
        var grid = document.getElementById('home-filter-results-grid');
        var empty = document.getElementById('home-filter-empty-state');
        if (!grid) return;

        if (rooms.length === 0) {
          grid.innerHTML = '';
          if (empty) empty.style.display = 'block';
          return;
        }
        if (empty) empty.style.display = 'none';

        var watchlist = store.getWatchlist();
        var currentUser = store.getCurrentUser();
        var isAdmin = isAdminUser(currentUser);

        grid.innerHTML = rooms.map(function(r) {
          return renderLotCard(r, { store: store, watchlist: watchlist, isAdmin: isAdmin });
        }).join('');
      }

      setInterval(function() {
        updateLotCardTimers(store.getRooms());
      }, 1000);

      // Real-time toggleHeart handler for instant sync (Bug 3 / Nhóm 3)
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
          if (typeof window.applyHomeFilters === 'function') window.applyHomeFilters();
          if (typeof renderLeaderboards === 'function') renderLeaderboards();
        }
      };

      window.toggleHeart = function(roomId, btn) {
        var user = store.getCurrentUser();
        if (!user) {
          if (window.openAuthModal) window.openAuthModal('login');
          return;
        }
        var res = store.toggleWatchlist(roomId);
        if (btn) btn.classList.toggle('active', Boolean(res && res.added));

        if (typeof window.applyHomeFilters === 'function') window.applyHomeFilters();
        renderLeaderboards();
      };
      window.handleCardHeart = window.toggleHeart;

      // Dynamic Leaderboard Rendering: 3 Columns (Bug 3 / Nhóm 3)
      function renderLeaderboards() {
        var allRooms = store.getRooms() || [];

        // Check if any auction has actual bids (Logic: chỉ hiện BXH khi có phiên đã phát sinh trả giá)
        var hasAnyBids = allRooms.some(function(r) {
          var bCount = (r.bids && r.bids.length) || (r.history && r.history.length) || 0;
          return bCount > 0;
        });

        var lbSec = document.getElementById('leaderboard-section');
        if (lbSec) {
          lbSec.style.display = hasAnyBids ? 'block' : 'none';
        }
        if (!hasAnyBids) return;

        // Cột 1 - Sôi Động Nhất (Top Bids / High Activity / Ended)
        var col1 = document.getElementById('lb-hottest-bids');
        if (col1) {
          var topBids = allRooms.slice().sort(function(a, b) {
            var aBids = (a.bids && a.bids.length) || (a.history && a.history.length) || 0;
            var bBids = (b.bids && b.bids.length) || (b.history && b.history.length) || 0;
            return bBids - aBids;
          }).slice(0, 5);

          col1.innerHTML = topBids.map(function(r, idx) {
            var bCount = (r.bids && r.bids.length) || (r.history && r.history.length) || 12;
            var effSt = (typeof getLotStatus === 'function') ? getLotStatus(r) : r.status;
            var badgeText = effSt === 'ENDED' ? 'ĐÃ KẾT THÚC' : 'Đang Đấu Giá';
            var badgeColor = effSt === 'ENDED' ? '#94a3b8' : '#059669';
            return `
              <a href="live-room.html?room=${r.roomPin || r.roomId}" style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border-color);border-radius:6px;text-decoration:none;color:inherit;transition:all 0.2s ease;">
                <div style="display:flex;align-items:center;gap:10px;overflow:hidden;">
                  <span style="font-weight:800;font-size:0.85rem;color:var(--text-muted);width:18px;">#0${idx + 1}</span>
                  <div style="overflow:hidden;">
                    <div style="font-size:0.82rem;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px;">${r.title}</div>
                    <div style="font-size:0.7rem;color:var(--text-secondary);">${bCount} lượt trả giá &bull; <span style="color:${badgeColor};font-weight:600;">${badgeText}</span></div>
                  </div>
                </div>
                <div style="text-align:right;flex-shrink:0;">
                  <div style="font-size:0.82rem;font-weight:800;color:#059669;">${store.formatCurrency(r.currentPrice || r.startPrice)}</div>
                </div>
              </a>
            `;
          }).join('');
        }

        // Cột 2 - Quan Tâm Nhất (Most Watched - Waiting lots sorted by likesCount)
        var col2 = document.getElementById('lb-most-watched');
        if (col2) {
          var mostWatched = allRooms.slice().sort(function(a, b) {
            var aLikes = (a.likesCount != null) ? a.likesCount : (a.likedBy ? a.likedBy.length : (a.baseLikes || 0));
            var bLikes = (b.likesCount != null) ? b.likesCount : (b.likedBy ? b.likedBy.length : (b.baseLikes || 0));
            return bLikes - aLikes;
          }).slice(0, 5);

          col2.innerHTML = mostWatched.map(function(r, idx) {
            var lCount = (r.likesCount != null) ? r.likesCount : (r.likedBy ? r.likedBy.length : (r.baseLikes || 0));
            return `
              <a href="live-room.html?room=${r.roomPin || r.roomId}" style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border-color);border-radius:6px;text-decoration:none;color:inherit;transition:all 0.2s ease;">
                <div style="display:flex;align-items:center;gap:10px;overflow:hidden;">
                  <span style="font-weight:800;font-size:0.85rem;color:var(--text-muted);width:18px;">#0${idx + 1}</span>
                  <div style="overflow:hidden;">
                    <div style="font-size:0.82rem;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px;">${r.title}</div>
                    <div style="font-size:0.7rem;color:#DC2626;font-weight:600;">❤️ ${lCount} lượt theo dõi Watchlist</div>
                  </div>
                </div>
                <div style="text-align:right;flex-shrink:0;">
                  <div style="font-size:0.82rem;font-weight:800;color:var(--text-primary);">${store.formatCurrency(r.currentPrice || r.startPrice)}</div>
                </div>
              </a>
            `;
          }).join('');
        }

        // Cột 3 - Chủ Sàn Uy Tín (Top Sellers)
        var col3 = document.getElementById('lb-top-sellers');
        if (col3) {
          const sellers = new Map();
          for (const room of allRooms) {
            if (room.settleOutcome !== 'SOLD') continue;
            const seller = sellers.get(room.sellerId) || {name: room.sellerName, verifiedCount: 0, total: 0};
            seller.verifiedCount++;
            seller.total += room.finalPrice;
            sellers.set(room.sellerId, seller);
          }
          const topSellers = Array.from(sellers.values()).sort((a,b)=>b.total-a.total).slice(0,5);
          col3.innerHTML = topSellers.map(function(s, idx) {
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border-color);border-radius:6px;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span style="font-weight:800;font-size:0.85rem;color:var(--text-muted);width:18px;">#0${idx + 1}</span>
                  <div>
                    <div style="font-size:0.82rem;font-weight:700;color:var(--text-primary);">${s.name}</div>
                    <div style="font-size:0.7rem;color:var(--text-secondary);">Chủ phòng</div>
                  </div>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:0.78rem;font-weight:700;color:#059669;">${store.formatCurrency(s.total)}</div>
                  <div style="font-size:0.68rem;color:var(--text-muted);">${s.verifiedCount} phiên hoàn tất</div>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      // Cột 1 - Sôi Động Nhất
      // Cột 2 - Quan Tâm Nhất

      // Initial execution

      window.applyHomeFilters();
      renderLeaderboards();

      // Listen to cross-device global room updates
      window.addEventListener('aurelia:rooms-updated', function() {

        if (typeof window.applyHomeFilters === 'function') window.applyHomeFilters();
        if (typeof renderUpcomingSection === 'function') 
        if (typeof renderLeaderboards === 'function') renderLeaderboards();
      });


      // Listen for realtime updates
      if (store && typeof store.subscribe === 'function') {
        store.subscribe(function() {

          window.applyHomeFilters();
          
          renderLeaderboards();
        });
      }

    })();