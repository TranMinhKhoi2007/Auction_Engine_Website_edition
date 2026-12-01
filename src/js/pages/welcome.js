import { catalogPhoto } from '../core/catalog-photo.js';
/**
 * AUCTION ENGINE - PAGE ENTRY: WELCOME
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/welcome.css';

import { finishAuthentication, getRequestedAuthDestination } from '../core/auth-navigation.js';
import { AureliaApp } from '../core/state.js';
import { authService } from '../core/auth.js';
import { showToast, getLotStatus, maskSecureEmail, generateFallbackSVG } from '../core/utils.js';
import { formatCurrency, formatUSD, formatCountdown, formatDate } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';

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
    // Render real lots dynamically from localStorage (Bug 2)
    function renderWelcomeLots() {
      const store = window.AureliaApp || window.AuctionStore;
      const grid = document.getElementById('welcome-lots-grid');
      if (!grid) return;

      const rooms = store ? store.getRooms() : [];
      // Prioritize WAITING lots first as requested
      const sorted = rooms.filter(lot => ['LIVE', 'WAITING'].includes(getLotStatus(lot)) && lot.status !== 'PENDING_APPROVAL').sort((a, b) => {
        const sA = (typeof getLotStatus === 'function') ? getLotStatus(a) : a.status;
        const sB = (typeof getLotStatus === 'function') ? getLotStatus(b) : b.status;
        if (sA === 'WAITING' && sB !== 'WAITING') return -1;
        if (sA !== 'WAITING' && sB === 'WAITING') return 1;
        return 0;
      });

      const displayLots = sorted.slice(0, 4);
      if (displayLots.length === 0) {
        grid.innerHTML = '<div style="color:#94A3B8;text-align:center;grid-column:1/-1;padding:30px;">Chưa có phiên đấu giá nào được mở.</div>';
        return;
      }

      grid.innerHTML = displayLots.map((lot, idx) => {
        const img = catalogPhoto((lot.images && lot.images[0]) || generateFallbackSVG(lot.title, lot.categoryName));
        const price = store ? store.formatCurrency(lot.currentPrice || lot.startPrice) : (lot.startPrice ? lot.startPrice.toLocaleString('vi-VN') + ' ₫' : '---');
        const st = (typeof getLotStatus === 'function') ? getLotStatus(lot) : lot.status;
        const statusBadge = st === 'LIVE' ? '<span class="pulse-dot"></span><span>LIVE ĐANG DIỄN RA</span>' : '<span style="color:#F59E0B;font-weight:700;">● PHÒNG CHỜ • SẮP MỞ</span>';
        return `
          <a class="lot-card" href="live-room.html?room=${encodeURIComponent(lot.roomPin || lot.roomId)}">
            <div class="lot-img-wrap">
              <img src="${img}" alt="${lot.title}" class="lot-img" loading="lazy">
              <div class="lot-time-pill" style="gap:6px;">
                ${statusBadge}
              </div>
            </div>
            <div class="lot-body">
              <div class="lot-cat">${lot.categoryName || 'Tài sản cao cấp'} &bull; Lot #${lot.lotNumber || (idx + 101)}</div>
              <div class="lot-title">${lot.title}</div>
              <div class="lot-foot">
                <div>
                  <div class="lot-price-label">Giá khởi điểm / Hiện tại</div>
                  <div class="lot-price-val font-mono">${price}</div>
                </div>
                <div class="lot-pin-badge">#${lot.roomPin || lot.roomId}</div>
              </div>
            </div>
          </a>
        `;
      }).join('');
    }

    function updateWelcomeAuthState() {
      try {
        const store = window.AureliaApp || window.AuctionStore;
        const user = store ? store.getCurrentUser() : null;
        const headerActions = document.getElementById('header-auth-actions');
        const heroPrimaryBtn = document.getElementById('btn-hero-primary-action');

        if (user && user.fullName) {
          if (headerActions) {
            headerActions.innerHTML = `
              <button type="button" class="btn-header-outline" onclick="logoutFromWelcome()">
                Đăng Xuất
              </button>
              <a href="index.html" class="btn-header-gold" style="text-decoration: none;">
                <span>Vào sàn đấu giá</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </a>
            `;
          }
          if (heroPrimaryBtn) {
            heroPrimaryBtn.innerHTML = `
              <span>Vào sàn đấu giá</span>
              <svg class="collection-arrow collection-arrow--right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            `;
            heroPrimaryBtn.onclick = function() { window.location.href = 'index.html'; };
          }
        } else {
          if (headerActions) {
            headerActions.innerHTML = `
              <button type="button" class="btn-header-outline" onclick="openAuthModal('register')">
                Đăng ký
              </button>
              <button type="button" class="btn-header-gold" onclick="openAuthModal('login')">
                <span>Đăng Nhập</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </button>
            `;
          }
          if (heroPrimaryBtn) {
            heroPrimaryBtn.innerHTML = `
              <span>Đăng nhập để tham gia</span>
              <svg class="collection-arrow collection-arrow--right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            `;
            heroPrimaryBtn.onclick = function() { if (window.openAuthModal) window.openAuthModal('login'); };
          }
        }
      } catch (err) {
        console.warn('updateWelcomeAuthState error:', err);
      }
    }

    function logoutFromWelcome() {
      AureliaApp.logout();
      localStorage.setItem('AURELIA_LOGGED_OUT', 'true');
      localStorage.setItem('AE_AUTH_LOGGED_OUT', 'true');
      localStorage.removeItem('ae_active_session_user');
      localStorage.removeItem('AURELIA_CURRENT_USER_V4');
      localStorage.removeItem('AE_V3_CURRENT_USER');
      localStorage.removeItem('AE_DB_CURRENT_USER_V2');
      localStorage.removeItem('AE_DB_CURRENT_USER');
      sessionStorage.clear();
      updateWelcomeAuthState();
      if (window.showToast) {
        window.showToast('Đã đăng xuất', 'Bạn đang ở trạng thái Khách tham quan sàn đấu giá.', 'info', 3000);
      }
    }

    // Initial query params check
    window.addEventListener('DOMContentLoaded', () => {
      renderWelcomeLots();
      updateWelcomeAuthState();
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (getRequestedAuthDestination()) {
        if (AureliaApp.getCurrentUser()) {
          finishAuthentication();
        } else if (window.openAuthModal) {
          window.openAuthModal('login');
        }
      } else if (tab === 'register') {
        if (window.openAuthModal) window.openAuthModal('register');
      } else if (tab === 'login') {
        if (window.openAuthModal) window.openAuthModal('login');
      }
    });