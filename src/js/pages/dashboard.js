/**
 * AUCTION ENGINE - PAGE ENTRY: DASHBOARD
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/dashboard.css';
const defaultAvatar = '/assets/images/user_avatar.webp';

import { AureliaApp } from '../core/state.js';
import { showToast, showConfirmModal, copyTextWithFeedback, getLotStatus, generateFallbackSVG } from '../core/utils.js';
import { catalogPhoto } from '../core/catalog-photo.js';
import { resolveCategoryDisplayName } from '../core/categories.js';
import { formatCurrency } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { initMobileNavSheet } from '../components/mobile-nav-sheet.js';
import {
  validateStartPrice,
  validateStepPrice,
  validateDurationFields,
  computeSafeAuctionPricing
} from '../utils/seller-form-validation.js';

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
        let targetDash = 'dashboard.html' + (window.location.search || '');
        window.location.replace('index.html?modal=auth&redirect=' + encodeURIComponent(targetDash));
      }
    })();

// =========================================
(function() {
      let store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      let activeTxFilter = 'ALL';
      let activeListedFilter = 'ALL';
      let latestFilteredUserTxs = [];

      function syncTxFilterButtons() {
        document.querySelectorAll('#dash-tx-filter-tabs [data-tx-filter]').forEach(function(btn) {
          let isMatch = btn.getAttribute('data-tx-filter') === activeTxFilter;
          btn.classList.toggle('active', isMatch);
          btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });
      }

      function syncListedFilterButtons() {
        document.querySelectorAll('#dash-listed-filter-tabs [data-listed-filter]').forEach(function(btn) {
          let isMatch = btn.getAttribute('data-listed-filter') === activeListedFilter;
          btn.classList.toggle('active', isMatch);
          btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });
      }

      // Tab switcher
      let mobileDashNav = initMobileNavSheet({ layoutSelector: '.dash-layout', sidebarSelector: '.dash-sidebar', itemSelector: '.dash-menu-item', sheetTitle: 'Không Gian Cá Nhân', triggerHint: 'Mục đang xem' });
      function switchTab(tabId) {
        let resolvedTab = tabId;
        if (tabId === 'tab-topup-history') {
          resolvedTab = 'tab-transaction-history';
          activeTxFilter = 'TOPUP';
          syncTxFilterButtons();
        } else if (tabId === 'tab-escrow-history') {
          resolvedTab = 'tab-transaction-history';
          activeTxFilter = 'ESCROW';
          syncTxFilterButtons();
        }
        document.querySelectorAll('.dash-menu-item').forEach(function(item) {
          item.classList.toggle('active', item.getAttribute('data-tab') === resolvedTab);
        });
        document.querySelectorAll('.dash-panel').forEach(function(panel) {
          panel.classList.toggle('active', panel.id === resolvedTab);
        });
        try {
          let urlSuffix = resolvedTab.replace('tab-', '');
          if (resolvedTab === 'tab-transaction-history' && activeTxFilter !== 'ALL') {
            urlSuffix += '&filter=' + encodeURIComponent(activeTxFilter);
          }
          history.replaceState(null, '', 'dashboard.html?tab=' + urlSuffix);
        } catch(e) {}
        if (typeof mobileDashNav !== 'undefined') mobileDashNav.sync();
        updateDashboardData();
      }

      window.switchTab = switchTab;

      document.querySelectorAll('.dash-menu-item').forEach(function(item) {
        item.addEventListener('click', function() {
          switchTab(this.getAttribute('data-tab'));
        });
      });

      document.querySelectorAll('#dash-tx-filter-tabs [data-tx-filter]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          activeTxFilter = this.getAttribute('data-tx-filter') || 'ALL';
          syncTxFilterButtons();
          try {
            let suffix = 'transaction-history' + (activeTxFilter !== 'ALL' ? '&filter=' + encodeURIComponent(activeTxFilter) : '');
            history.replaceState(null, '', 'dashboard.html?tab=' + suffix);
          } catch (e) {}
          updateDashboardData();
        });
      });

      let dashTxExportCsvBtn = document.getElementById('dash-tx-export-csv');
      if (dashTxExportCsvBtn) {
        dashTxExportCsvBtn.addEventListener('click', function() {
          if (!latestFilteredUserTxs.length) {
            showToast('Chưa có dữ liệu', 'Không có giao dịch nào trong bộ lọc hiện tại để tải sao kê.', 'warning');
            return;
          }
          let csvEscape = function(val) {
            let str = String(val == null ? '' : val).replace(/"/g, '""');
            return '"' + str + '"';
          };
          let headers = [
            'Mã giao dịch',
            'Thời gian',
            'Nghiệp vụ',
            'Phiên / Phương thức',
            'Mã PIN',
            'Chi tiết hạch toán',
            'Biến động ví (VNĐ)',
            'Trạng thái'
          ];
          let lines = [headers.map(csvEscape).join(',')];
          latestFilteredUserTxs.forEach(function(row) {
            let signedAmount = (row.deltaVal > 0 ? '+' : (row.deltaVal < 0 ? '-' : '')) + String(Math.abs(row.deltaVal));
            lines.push([
              row.rawId,
              row.timeFormatted,
              row.actionTitle,
              row.relatedLabel,
              row.pin ? ('#' + row.pin) : '',
              row.accountingText,
              signedAmount,
              row.statusLabel
            ].map(csvEscape).join(','));
          });
          let blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
          let dlUrl = URL.createObjectURL(blob);
          let link = document.createElement('a');
          link.href = dlUrl;
          link.download = 'sao-ke-giao-dich-auctionengine-' + new Date().toISOString().slice(0, 10) + '.csv';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(function() { URL.revokeObjectURL(dlUrl); }, 1000);
          showToast('Đã tải sao kê (.csv)', 'Đã tải xuống ' + latestFilteredUserTxs.length + ' bản ghi giao dịch.', 'success');
        });
      }

      document.querySelectorAll('#dash-listed-filter-tabs [data-listed-filter]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          activeListedFilter = this.getAttribute('data-listed-filter') || 'ALL';
          syncListedFilterButtons();
          updateDashboardData();
        });
      });

      // Parse initial query param tab & optional filter
      let urlParams = new URLSearchParams(window.location.search);
      let initialFilter = (urlParams.get('filter') || '').toUpperCase();
      if (['ALL', 'TOPUP', 'ESCROW', 'SETTLEMENT', 'PAYOUT'].indexOf(initialFilter) > -1) {
        activeTxFilter = initialFilter;
        syncTxFilterButtons();
      }
      let initialTab = urlParams.get('tab');
      if (initialTab) {
        switchTab('tab-' + initialTab);
      }

      function resolveDashRoomImage(r) {
        let raw = (r && r.images && r.images[0]) || (r && r.image) || '';
        let img = raw ? String(catalogPhoto(raw)).trim() : '';
        if (
          img.startsWith('/api/media/') ||
          img.startsWith('data:image/') ||
          img.startsWith('http://') ||
          img.startsWith('https://') ||
          img.startsWith('assets/') ||
          img.startsWith('/assets/')
        ) {
          return img;
        }
        return generateFallbackSVG(r && r.title, r && r.categoryName);
      }

      function updateDashboardData() {
        let user = store.getCurrentUser();
        if (!user) {
          if (window.__aeLoggingOut) return;
          let targetDashRetry = 'dashboard.html' + (window.location.search || '');
          window.location.replace('index.html?modal=auth&redirect=' + encodeURIComponent(targetDashRetry));
          return;
        }

        const recover = document.getElementById('recover-local-profile');
        if (recover) {
          let old;
          try {
            old = JSON.parse(window.localStorage.getItem(store.STORAGE_KEYS.USERS) || '[]')
              .find(entry => entry.uid === user.uid && entry.paddleId === user.paddleId);
          } catch { /* No readable legacy profile on this origin. */ }
          const eligible = user.isAdmin && old && !old.walletEscrow && !user.walletEscrow &&
            Number.isSafeInteger(old.walletAvailable) && user.walletAvailable === 25000000000 &&
            user.avatar === 'assets/images/user_thang.webp' && !store.getTransactions().length &&
            (old.avatar !== user.avatar || old.walletAvailable !== user.walletAvailable);
          recover.style.display = eligible ? '' : 'none';
          recover.hidden = !eligible;
          recover.onclick = eligible ? async () => {
            const ok = await showConfirmModal({
              title: 'Khôi phục hồ sơ cũ',
              message: 'Dùng ảnh cũ và khôi phục số dư từ ' + store.formatCurrency(user.walletAvailable) +
                ' thành ' + store.formatCurrency(old.walletAvailable) + ' cho ' + user.paddleId + '?',
              confirmText: 'Khôi phục',
              cancelText: 'Hủy bỏ',
              variant: 'warning'
            });
            if (!ok) return;
            const {uid, paddleId, avatar, walletAvailable, walletEscrow} = old;
            reportProfileResult(store.recoverLegacyProfile({uid,paddleId,avatar,walletAvailable,walletEscrow:walletEscrow || 0}), 'Đã khôi phục hồ sơ cũ.');
          } : null;
        }
        // Header info
        let elName = document.getElementById('dash-user-name');
        if (elName) elName.textContent = user.fullName || 'Thành Viên';
        let paddleText = user.paddleId || '#PD-0000';
        let elPaddle = document.getElementById('dash-user-paddle');
        if (elPaddle) elPaddle.textContent = paddleText;
        let copyPaddleBtn = document.getElementById('btn-copy-dash-paddle');
        if (copyPaddleBtn) {
          copyPaddleBtn.onclick = function() {
            copyTextWithFeedback(paddleText, 'Đã sao chép mã thẻ', 'Mã thẻ đấu giá ' + paddleText + ' đã được sao chép.');
          };
        }

        let elAvatar = document.getElementById('dash-user-avatar');
        if (elAvatar) {
          elAvatar.src = user.avatar || defaultAvatar;
          elAvatar.alt = user.fullName || 'Thành Viên';
        }
        let preview = document.getElementById('prof-current-avatar-preview');
        if (preview) preview.src = user.avatar || defaultAvatar;
        document.querySelectorAll('.profile-avatar-option').forEach(function(option) {
          option.setAttribute('aria-pressed', String(option.firstElementChild.src === user.avatar));
        });
        let elRoleBadge = document.getElementById('dash-user-role-badge');
        if (elRoleBadge) {
          let isAdminUser = user.role === 'admin' || user.isAdmin;
          elRoleBadge.className = 'dash-role-badge ' + (isAdminUser ? 'dash-role-badge--admin' : 'dash-role-badge--member');
          if (isAdminUser) {
            elRoleBadge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11 14 15 10"></polyline></svg><span>Super Admin</span>';
          } else {
            elRoleBadge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11 14 15 10"></polyline></svg><span>Thành viên</span>';
          }
        }

        // Retain drafts when another transaction refreshes the dashboard.
        for (const [field, value] of Object.entries({name:user.fullName, email:user.email, address:user.address})) {
          const input = document.getElementById('prof-input-' + field);
          if (!input) continue;
          if (input.dataset.owner !== user.uid || input.value === input.defaultValue) {
            input.value = value || '';
          }
          input.defaultValue = value || '';
          input.dataset.owner = user.uid;
        }
        // Wallet balances
        let avail = user.walletAvailable || 0;
        let locked = user.walletEscrow || 0;
        let total = avail + locked;

        let elAvail = document.getElementById('wallet-val-available');
        if (elAvail) elAvail.textContent = store.formatCurrency(avail);
        let elLocked = document.getElementById('wallet-val-locked');
        if (elLocked) elLocked.textContent = store.formatCurrency(locked);
        let elTotal = document.getElementById('wallet-val-total');
        if (elTotal) elTotal.textContent = store.formatCurrency(total);

        function renderDashEmptyState(opts) {
          let cls = opts.fullGrid ? 'dash-listed-empty dash-listed-empty--grid' : 'dash-listed-empty';
          let cta = opts.ctaHref
            ? `<a href="${opts.ctaHref}" class="btn btn-primary dash-listed-empty__cta">${opts.ctaLabel}</a>`
            : '';
          return `
            <div class="${cls}">
              <div class="dash-listed-empty__icon" aria-hidden="true">${opts.iconSvg}</div>
              <div class="dash-listed-empty__title">${opts.title}</div>
              <p class="dash-listed-empty__desc">${opts.desc}</p>
              ${cta}
            </div>
          `;
        }

        function escapeDashHtml(val) {
          return String(val == null ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
        }

        function formatDashMoney(val) {
          return String(store.formatCurrency(val)).replace(/\s+₫$/, '\u00A0₫');
        }

        function formatDashTimeMinute(ts) {
          let d = new Date(Number(ts) || Date.now());
          if (Number.isNaN(d.getTime())) return '—';
          let hh = String(d.getHours()).padStart(2, '0');
          let mm = String(d.getMinutes()).padStart(2, '0');
          let dd = String(d.getDate()).padStart(2, '0');
          let mo = String(d.getMonth() + 1).padStart(2, '0');
          let yyyy = d.getFullYear();
          return hh + ':' + mm + ' \u2022 ' + dd + '/' + mo + '/' + yyyy;
        }

        function formatDashShortTxCode(rawId) {
          let str = String(rawId || '').trim();
          let m = str.match(/^(?:tx|dep)-(\d+)-(\d+)$/i);
          if (m) {
            return '#TX-' + m[1].slice(-4) + m[2];
          }
          let digits = str.replace(/\D+/g, '');
          if (digits.length >= 4) {
            return '#TX-' + digits.slice(-7);
          }
          return '#' + (str ? str.toUpperCase() : 'TX-0000');
        }

        function getDashTxIconSvg(type) {
          if (type === 'SETTLEMENT') {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 12l2 2 4-4"></path><path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z"></path></svg>';
          }
          if (type === 'SETTLEMENT_PAYOUT') {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
          }
          if (type === 'ESCROW_LOCK') {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
          }
          if (type === 'REFUND' || type === 'ESCROW_REFUND') {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>';
          }
          if (type === 'SETTLEMENT_DEFAULT') {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
          }
          return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>';
        }

        function resolveRoomFromTx(tx, allRooms) {
          if (tx.roomId || tx.roomPin) {
            let direct = store.getRoom(tx.roomId || tx.roomPin);
            if (direct) return direct;
          }
          let text = String(tx.title || tx.desc || '');
          let pinMatch = text.match(/#(?:LOT-)?(\d{3,8})/i) || text.match(/Lot\s*#(\d{2,6})/i);
          if (pinMatch) {
            let code = pinMatch[1];
            let found = allRooms.find(function(r) {
              return String(r.roomPin) === code || String(r.lotNumber) === code || r.roomId === ('room-' + code);
            });
            if (found) return found;
          }
          return null;
        }

        // 3. Unified User Transaction History Ledger (5 Fintech Accounting Columns)
        let dashTxTbody = document.getElementById('dash-tx-tbody');
        let dashTxCountEl = document.getElementById('dash-tx-total-count');
        if (dashTxTbody) {
          let allRoomsForTx = store.getRooms ? store.getRooms() : [];
          let rawUserTxs = (store.getTransactions ? store.getTransactions() : []).filter(function(t) {
            return t && (!t.uid || t.uid === user.uid);
          });
          let userDeposits = (store.getDeposits ? store.getDeposits() : []).filter(function(d) {
            return d && (d.uid === user.uid || d.paddleId === user.paddleId);
          });

          // Copy raw transactions & reconcile deposit statuses
          let ledgerItems = rawUserTxs.map(function(t) { return Object.assign({}, t); });

          userDeposits.forEach(function(dep) {
            let matchingLockTx = ledgerItems.find(function(tx) {
              if (tx.type !== 'ESCROW_LOCK') return false;
              if (tx.depositId && tx.depositId === dep.id) return true;
              return (tx.roomId === dep.roomId || (dep.roomPin && tx.roomPin === dep.roomPin)) &&
                Number(tx.amount) === Number(dep.amount);
            });
            let mappedLockStatus = dep.status === 'APPLIED_TO_WIN'
              ? 'APPLIED_TO_WIN'
              : (dep.status === 'FORFEITED'
                  ? 'DEDUCTED'
                  : (dep.status === 'REFUNDED' ? 'COMPLETED' : 'LOCKED'));

            if (matchingLockTx) {
              matchingLockTx.status = mappedLockStatus;
              if (!matchingLockTx.roomId) matchingLockTx.roomId = dep.roomId;
              if (!matchingLockTx.roomPin) matchingLockTx.roomPin = dep.roomPin;
            } else {
              // Backfill legacy deposit without ESCROW_LOCK transaction record
              ledgerItems.push({
                id: dep.id || ('dep-' + (dep.timestamp || Date.now())),
                uid: user.uid,
                type: 'ESCROW_LOCK',
                amount: Number(dep.amount) || 0,
                walletDelta: -(Number(dep.amount) || 0),
                roomId: dep.roomId,
                roomPin: dep.roomPin || '',
                depositId: dep.id || '',
                timestamp: Number(dep.timestamp) || Date.now(),
                status: mappedLockStatus,
                method: 'Ký quỹ Escrow 15%'
              });
            }

            // Backfill legacy refunded deposit only if no REFUND tx exists for it
            let depRoom = store.getRoom(dep.roomId);
            let roomEndedNotWinner = Boolean(
              depRoom &&
              (depRoom.status === 'ENDED' || ((typeof getLotStatus === 'function') && getLotStatus(depRoom) === 'ENDED')) &&
              depRoom.winnerUid !== user.uid
            );
            if (dep.status === 'REFUNDED' || roomEndedNotWinner) {
              let hasRefundRecord = ledgerItems.some(function(tx) {
                if (tx.type !== 'REFUND' && tx.type !== 'ESCROW_REFUND') return false;
                if (tx.depositId && tx.depositId === dep.id) return true;
                let txRoom = resolveRoomFromTx(tx, allRoomsForTx);
                return (tx.roomId === dep.roomId || (dep.roomPin && tx.roomPin === dep.roomPin) || (txRoom && txRoom.roomId === dep.roomId)) &&
                  Number(tx.amount) === Number(dep.amount);
              });
              if (!hasRefundRecord) {
                ledgerItems.push({
                  id: 'tx-' + ((Number(dep.timestamp) || Date.now()) + 1000) + '-100',
                  uid: user.uid,
                  type: 'REFUND',
                  amount: Number(dep.amount) || 0,
                  walletDelta: Number(dep.amount) || 0,
                  roomId: dep.roomId,
                  roomPin: dep.roomPin || (depRoom ? depRoom.roomPin : ''),
                  roomTitle: depRoom ? depRoom.title : '',
                  depositId: dep.id || '',
                  timestamp: (Number(dep.timestamp) || Date.now()) + 1000,
                  status: 'REFUNDED',
                  method: 'Hoàn Tiền Ký Quỹ Escrow 100%'
                });
              }
            }
          });

          // Sort newest first; if timestamp ties, put settlement/refund/payout above initial lock
          let typeRank = { SETTLEMENT_PAYOUT: 5, SETTLEMENT: 4, SETTLEMENT_DEFAULT: 4, REFUND: 3, ESCROW_REFUND: 3, ESCROW_LOCK: 2, TOPUP: 1, WITHDRAW: 1 };
          ledgerItems.sort(function(a, b) {
            let diff = (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0);
            if (diff !== 0) return diff;
            return (typeRank[b.type] || 0) - (typeRank[a.type] || 0);
          });

          let filteredItems = ledgerItems.filter(function(tx) {
            let t = String(tx.type || '').toUpperCase();
            if (activeTxFilter === 'TOPUP') return t === 'TOPUP' || t === 'WITHDRAW';
            if (activeTxFilter === 'ESCROW') return t === 'ESCROW_LOCK' || t === 'REFUND' || t === 'ESCROW_REFUND' || t === 'SETTLEMENT_DEFAULT';
            if (activeTxFilter === 'SETTLEMENT') return t === 'SETTLEMENT';
            if (activeTxFilter === 'PAYOUT') return t === 'SETTLEMENT_PAYOUT';
            return true;
          });

          if (dashTxCountEl) {
            dashTxCountEl.textContent = filteredItems.length + ' giao dịch';
          }

          if (filteredItems.length === 0) {
            latestFilteredUserTxs = [];
            let emptyTitle = activeTxFilter === 'ALL'
              ? 'Chưa có phát sinh giao dịch nào'
              : 'Không có giao dịch thuộc nhóm này';
            let emptyDesc = activeTxFilter === 'ALL'
              ? 'Mọi biến động nạp ví, đặt cọc ký quỹ 15%, hoàn cọc, tất toán phiên thắng và nhận tiền bán sẽ được hạch toán minh bạch tại đây.'
              : 'Hãy chuyển sang tab "Tất cả" để xem toàn bộ lịch sử biến động ví và ký quỹ Escrow của bạn.';
            dashTxTbody.innerHTML = '<tr><td colspan="5" class="dash-tx-empty-cell">' + renderDashEmptyState({
              iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>',
              title: emptyTitle,
              desc: emptyDesc
            }) + '</td></tr>';
          } else {
            let exportRows = [];
            let stripHtmlTags = function(html) {
              return String(html || '').replace(/<[^>]*>/g, '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
            };
            dashTxTbody.innerHTML = filteredItems.map(function(tx) {
              let type = String(tx.type || 'TRANSFER').toUpperCase();
              let room = resolveRoomFromTx(tx, allRoomsForTx);
              let rawText = String(tx.title || tx.desc || '');
              let extractedPinMatch = rawText.match(/#(?:LOT-)?(\d{3,8})/i) || rawText.match(/Lot\s*#(\d{2,6})/i);
              let pin = tx.roomPin || (room && room.roomPin) || (extractedPinMatch ? extractedPinMatch[1] : '');
              let lotTitle = tx.roomTitle || (room && room.title) || '';
              if (!lotTitle && rawText) {
                let parenMatch = rawText.match(/\(([^)]+)\)\s*$/);
                if (parenMatch && !/tịch thu|kết thúc/i.test(parenMatch[1])) {
                  lotTitle = parenMatch[1].trim();
                } else if (/Lot\s*#\d+\s+(.+)$/i.test(rawText)) {
                  lotTitle = rawText.replace(/^.*Lot\s*#\d+\s+/i, '').trim();
                }
              }

              // Column 2: Business Action & Related Lot
              let actionTitle = 'Giao dịch ví';
              if (type === 'SETTLEMENT') actionTitle = 'Tất toán thắng đấu giá';
              else if (type === 'SETTLEMENT_PAYOUT') actionTitle = 'Nhận tiền bán tài sản';
              else if (type === 'ESCROW_LOCK') actionTitle = 'Đặt cọc ký quỹ (15%)';
              else if (type === 'REFUND' || type === 'ESCROW_REFUND') {
                actionTitle = (tx.refundReason === 'CANCELLED' || /hủy phiên/i.test(rawText))
                  ? 'Hoàn cọc hủy phiên'
                  : 'Hoàn tiền ký quỹ 100%';
              } else if (type === 'SETTLEMENT_DEFAULT') actionTitle = 'Khấu trừ cọc vi phạm';
              else if (type === 'TOPUP') actionTitle = 'Nạp tiền vào ví';
              else if (type === 'WITHDRAW') actionTitle = 'Rút tiền khỏi ví';

              let subMetaHtml = '';
              if (type === 'TOPUP' || type === 'WITHDRAW') {
                subMetaHtml = '<span class="dash-tx-submeta">' + escapeDashHtml(tx.method || 'Chuyển khoản ngân hàng') + '</span>';
              } else if (lotTitle || pin) {
                let displayLot = lotTitle || 'Phiên đấu giá';
                let innerLotHtml = '<span class="dash-tx-lot-name">' + escapeDashHtml(displayLot) + '</span>' +
                  (pin ? ('<span class="dash-tx-pin">(#' + escapeDashHtml(pin) + ')</span>') : '');
                if (room && (room.roomPin || room.roomId)) {
                  subMetaHtml = '<a href="live-room.html?room=' + encodeURIComponent(room.roomPin || room.roomId) + '" class="dash-tx-lot-link" title="' + escapeDashHtml(displayLot + (pin ? ' (#' + pin + ')' : '')) + '">' + innerLotHtml + '</a>';
                } else {
                  subMetaHtml = '<span class="dash-tx-lot-static" title="' + escapeDashHtml(displayLot + (pin ? ' (#' + pin + ')' : '')) + '">' + innerLotHtml + '</span>';
                }
              } else {
                subMetaHtml = '<span class="dash-tx-submeta">' + escapeDashHtml(tx.method || 'Ví Escrow') + '</span>';
              }

              // Column 3: Accounting Breakdown & Column 4: Signed Wallet Delta
              let acctLine1 = '';
              let acctLine2 = '';
              let deltaVal = 0;
              let deltaClass = 'dash-tx-delta--out';

              if (type === 'SETTLEMENT') {
                let hammerPrice = tx.hammerPrice != null
                  ? Number(tx.hammerPrice)
                  : (Number(tx.amount) || Number(room && (room.finalPrice || room.currentPrice)) || 0);
                let matchedDep = userDeposits.find(function(d) {
                  return (room && (d.roomId === room.roomId || d.roomPin === room.roomPin)) || (pin && d.roomPin === pin);
                });
                let depDeducted = tx.depositDeducted != null
                  ? Number(tx.depositDeducted)
                  : (matchedDep ? Number(matchedDep.amount) : (Number(room && room.depositAmount) || Math.round((Number(room && room.startPrice) || 0) * 0.15)));
                let netOut = tx.walletDelta != null ? Math.abs(Number(tx.walletDelta)) : Math.max(0, hammerPrice - depDeducted);
                deltaVal = -netOut;
                deltaClass = 'dash-tx-delta--out';
                acctLine1 = 'Giá gõ búa: <strong class="dash-tx-money">' + formatDashMoney(hammerPrice) + '</strong>';
                acctLine2 = 'Khấu trừ cọc: <span class="dash-tx-money">' + formatDashMoney(depDeducted) + '</span>';
              } else if (type === 'SETTLEMENT_PAYOUT') {
                let saleAmt = Number(tx.hammerPrice || tx.amount) || 0;
                deltaVal = saleAmt;
                deltaClass = 'dash-tx-delta--in';
                acctLine1 = 'Giá chốt phiên: <strong class="dash-tx-money">' + formatDashMoney(saleAmt) + '</strong>';
                acctLine2 = 'Giải ngân 100% về ví khả dụng';
              } else if (type === 'ESCROW_LOCK') {
                let lockAmt = Number(tx.amount) || 0;
                let startPr = Number(tx.startPrice) || Number(room && room.startPrice) || Math.round(lockAmt / 0.15);
                deltaVal = -lockAmt;
                deltaClass = 'dash-tx-delta--out';
                acctLine1 = 'Tạm khóa 15% vào quỹ Escrow';
                acctLine2 = 'Giá khởi điểm: <span class="dash-tx-money">' + formatDashMoney(startPr) + '</span>';
              } else if (type === 'REFUND' || type === 'ESCROW_REFUND') {
                let refAmt = Number(tx.amount) || 0;
                deltaVal = refAmt;
                deltaClass = 'dash-tx-delta--in';
                acctLine1 = 'Mở khóa 100% tiền cọc Escrow';
                acctLine2 = (tx.refundReason === 'CANCELLED' || /hủy phiên/i.test(rawText))
                  ? 'Hoàn trả do phiên bị hủy'
                  : 'Phiên kết thúc không trúng thầu';
              } else if (type === 'SETTLEMENT_DEFAULT') {
                let forfeitAmt = Number(tx.amount) || 0;
                deltaVal = -forfeitAmt;
                deltaClass = 'dash-tx-delta--danger';
                acctLine1 = 'Không đủ số dư tất toán 85%';
                acctLine2 = 'Khấu trừ 100% tiền cọc ký quỹ';
              } else if (type === 'WITHDRAW') {
                let wdAmt = Number(tx.amount) || 0;
                deltaVal = -wdAmt;
                deltaClass = 'dash-tx-delta--out';
                acctLine1 = 'Rút từ số dư ví khả dụng';
                acctLine2 = 'Phí giao dịch: <span class="dash-tx-money">0\u00A0₫</span>';
              } else {
                let topAmt = Number(tx.amount) || 0;
                deltaVal = topAmt;
                deltaClass = 'dash-tx-delta--in';
                acctLine1 = 'Cộng trực tiếp vào ví khả dụng';
                acctLine2 = 'Phí giao dịch: <span class="dash-tx-money">0\u00A0₫</span>';
              }

              let deltaPrefix = deltaVal > 0 ? '+' : (deltaVal < 0 ? '-' : '');
              let deltaText = deltaPrefix + formatDashMoney(Math.abs(deltaVal));

              // Column 5: Status Pill Badge (Hoàn tất / Đang khóa cọc / Đã khấu trừ)
              let stUpper = String(tx.status || 'SUCCESS').toUpperCase();
              let badgeLabel = 'Hoàn tất';
              let badgeMod = 'dash-tx-pill--done';
              if (type === 'ESCROW_LOCK') {
                if (stUpper === 'LOCKED') {
                  badgeLabel = 'Đang khóa cọc';
                  badgeMod = 'dash-tx-pill--locked';
                } else if (stUpper === 'APPLIED_TO_WIN' || stUpper === 'DEDUCTED') {
                  badgeLabel = 'Đã khấu trừ';
                  badgeMod = 'dash-tx-pill--deducted';
                } else {
                  badgeLabel = 'Hoàn tất';
                  badgeMod = 'dash-tx-pill--done';
                }
              } else if (type === 'SETTLEMENT_DEFAULT' || stUpper === 'FORFEITED') {
                badgeLabel = 'Đã khấu trừ';
                badgeMod = 'dash-tx-pill--danger';
              }

              let shortCode = formatDashShortTxCode(tx.id);
              let timeFormatted = formatDashTimeMinute(tx.timestamp);
              let relatedLabel = (type === 'TOPUP' || type === 'WITHDRAW')
                ? (tx.method || 'Chuyển khoản ngân hàng')
                : (lotTitle || tx.method || 'Ví Escrow');
              let acctPlain1 = stripHtmlTags(acctLine1);
              let acctPlain2 = stripHtmlTags(acctLine2);
              exportRows.push({
                rawId: tx.id || shortCode,
                timeFormatted: timeFormatted,
                actionTitle: actionTitle,
                relatedLabel: relatedLabel,
                pin: pin,
                accountingText: acctPlain2 ? (acctPlain1 + ' | ' + acctPlain2) : acctPlain1,
                deltaVal: deltaVal,
                statusLabel: badgeLabel
              });

              return `
                <tr class="dash-tx-row">
                  <td class="dash-tx-cell dash-tx-cell--time">
                    <div class="dash-tx-time">${escapeDashHtml(timeFormatted)}</div>
                    <div class="dash-tx-code font-mono" title="${escapeDashHtml(tx.id)}">${escapeDashHtml(shortCode)}</div>
                  </td>
                  <td class="dash-tx-cell dash-tx-cell--action">
                    <div class="dash-tx-action-wrap">
                      <span class="dash-tx-icon" aria-hidden="true">${getDashTxIconSvg(type)}</span>
                      <div class="dash-tx-action-text">
                        <div class="dash-tx-action-title">${escapeDashHtml(actionTitle)}</div>
                        <div class="dash-tx-action-sub">${subMetaHtml}</div>
                      </div>
                    </div>
                  </td>
                  <td class="dash-tx-cell dash-tx-cell--accounting">
                    <div class="dash-tx-acct-line1">${acctLine1}</div>
                    <div class="dash-tx-acct-line2">${acctLine2}</div>
                  </td>
                  <td class="dash-tx-cell dash-tx-cell--delta">
                    <span class="dash-tx-delta ${deltaClass}">${deltaText}</span>
                  </td>
                  <td class="dash-tx-cell dash-tx-cell--status">
                    <span class="dash-tx-pill ${badgeMod}">${badgeLabel}</span>
                  </td>
                </tr>
              `;
            }).join('');
            latestFilteredUserTxs = exportRows;
          }
        }

        // 5. Active auctions
        let activeRooms = store.getUserActiveLots ? store.getUserActiveLots() : [];
        let activeGrid = document.getElementById('dash-active-grid');
        if (activeGrid) {
          if (activeRooms.length === 0) {
            activeGrid.innerHTML = renderDashEmptyState({
              fullGrid: true,
              iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>',
              title: 'Bạn chưa tham gia phiên đấu giá nào',
              desc: 'Hiện tại bạn chưa đặt giá hoặc ký quỹ phiên nào đang mở sàn.',
              ctaHref: 'auctions.html',
              ctaLabel: 'Khám Phá Các Phiên Đang Mở'
            });
          } else {
            activeGrid.innerHTML = activeRooms.map(function(r) {
              let isLeader = r.leaderUid === user.uid || r.leaderPaddleId === user.paddleId;
              let isLive = getLotStatus(r) === 'LIVE';
              let img = resolveDashRoomImage(r);
              return `
                <div style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <div style="height:170px;position:relative;background:#0F172A;">
                      <img src="${img}" style="width:100%;height:100%;object-fit:cover;" alt="${r.title}"/>
                      <div style="position:absolute;top:10px;left:10px;">
                        <span class="badge ${isLive ? 'badge--live' : 'badge--waiting'}">
                          ${isLive ? 'ĐANG MỞ' : 'CHỜ MỞ'}
                        </span>
                      </div>
                      <div style="position:absolute;bottom:10px;right:10px;background:rgba(15,23,42,0.85);backdrop-filter:blur(4px);padding:3px 8px;border-radius:4px;color:#FFF;font-size:0.7rem;font-family:var(--font-mono);font-weight:700;">
                        PIN #${r.roomPin || r.roomId}
                      </div>
                    </div>
                    <div style="padding:16px;">
                      <h4 style="font-size:0.95rem;font-weight:700;margin:0 0 6px 0;color:var(--text-primary);line-height:1.35;">${r.title}</h4>
                      <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:8px;">
                        Giá hiện tại: <strong class="font-mono price-val" style="color:var(--text-primary);">${store.formatCurrency(r.currentPrice || r.startPrice)}</strong>
                      </div>
                      <div style="font-size:0.72rem;color:var(--text-secondary);">
                        Người dẫn đầu: <strong>${r.leaderName || 'Nhà Sưu Tầm'} (${r.leaderPaddleId || '#PD-****'})</strong>
                      </div>
                    </div>
                  </div>
                  <div style="padding:12px 16px;border-top:1px solid var(--border-color);background:var(--bg-subtle);">
                    <a href="live-room.html?room=${r.roomPin || r.roomId}" class="btn btn-primary" style="font-size:0.78rem;width:100%;text-align:center;justify-content:center;">
                      ${isLeader ? 'Theo Dõi Phòng Đấu Giá &rarr;' : 'Vào Đặt Giá Lại Ngay &rarr;'}
                    </a>
                  </div>
                </div>
              `;
            }).join('');
          }
        }

        // 6. Watchlist
        let watchedRooms = store.getWatchedRooms ? store.getWatchedRooms() : [];
        let watchGrid = document.getElementById('dash-watchlist-grid');
        let watchEmpty = document.getElementById('dash-watchlist-empty');
        if (watchGrid) {
          if (watchedRooms.length === 0) {
            watchGrid.innerHTML = '';
            if (watchEmpty) watchEmpty.style.display = 'flex';
          } else {
            if (watchEmpty) watchEmpty.style.display = 'none';
            watchGrid.innerHTML = watchedRooms.map(function(r) {
              let img = resolveDashRoomImage(r);
              return `
                <div style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <div style="height:180px;position:relative;background:#0F172A;">
                      <img src="${img}" style="width:100%;height:100%;object-fit:cover;" alt="${r.title}"/>
                      <button type="button" class="lot-card-heart-btn active" onclick="window.toggleDashboardWatchlist('${r.roomId}')" title="Bỏ theo dõi" style="position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:50%;background:#FFF;color:#DC2626;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.2);">
                        <svg viewBox="0 0 24 24" style="width:16px;height:16px;fill:#DC2626;stroke:#DC2626;"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                      </button>
                      <div style="position:absolute;bottom:10px;left:10px;background:rgba(15,23,42,0.85);backdrop-filter:blur(4px);padding:3px 8px;border-radius:4px;color:#FFF;font-size:0.7rem;font-family:var(--font-mono);font-weight:700;">
                        PIN #${r.roomPin || r.roomId}
                      </div>
                    </div>
                    <div style="padding:16px;">
                      <div style="font-size:0.74rem;font-weight:700;color:var(--text-muted);margin-bottom:4px;">${resolveCategoryDisplayName(r.category, r.categoryName, store.getCategories ? store.getCategories() : [])}</div>
                      <h4 style="font-size:0.95rem;font-weight:700;color:var(--text-primary);margin:0 0 8px 0;line-height:1.35;">${r.title}</h4>
                      <div style="font-size:0.78rem;color:var(--text-muted);">
                        Giá hiện tại: <strong class="font-mono price-val" style="color:var(--text-primary);">${store.formatCurrency(r.currentPrice || r.startPrice)}</strong>
                      </div>
                    </div>
                  </div>
                  <div style="padding:12px 16px;border-top:1px solid var(--border-color);display:flex;justify-content:space-between;align-items:center;background:var(--bg-subtle);">
                    <button type="button" onclick="window.toggleDashboardWatchlist('${r.roomId}')" class="btn btn-outline" style="font-size:0.72rem;padding:5px 10px;color:#DC2626;">
                      Xóa Khỏi Watchlist
                    </button>
                    <a href="live-room.html?room=${r.roomPin || r.roomId}" class="btn btn-primary" style="font-size:0.72rem;padding:5px 12px;">
                      Vào Phòng &rarr;
                    </a>
                  </div>
                </div>
              `;
            }).join('');
          }
        }

        // 7. Won lots (Consistent Desktop Horizontal List + 4-Step Mobile + 3-Zone Transaction Detail Modal)
        let wonLots = store.getUserWonLots ? store.getUserWonLots() : [];
        let wonGrid = document.getElementById('dash-won-grid');
        if (wonGrid) {
          if (!wonLots || wonLots.length === 0) {
            wonGrid.innerHTML = renderDashEmptyState({
              iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"></circle><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"></path></svg>',
              title: 'Bạn chưa thắng thầu phiên đấu giá nào',
              desc: 'Các phiên đấu giá bạn trả giá cao nhất khi kết thúc sẽ hiển thị tại đây kèm chứng thư sở hữu.',
              ctaHref: 'auctions.html',
              ctaLabel: 'Khám Phá Các Phiên Đang Mở'
            });
          } else {
            let checkCircleSvg = '<svg class="dash-won-step-icon dash-won-step-icon--done" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 11 14 15 10"></polyline></svg>';
            let pendingCircleSvg = '<svg class="dash-won-step-icon dash-won-step-icon--pending" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>';
            let arrowRightSvg = '<svg class="dash-won-cta-arrow" viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';

            wonGrid.innerHTML = wonLots.map(function(r) {
              let isPaid = r.isFullyPaid === true;
              let hammerVal = Number(r.finalPrice || r.currentPrice || r.startPrice || 0);
              let lotCode = r.lotNumber || (r.roomPin ? String(r.roomPin).slice(0, 3) : '---');
              let pinCode = r.roomPin || r.roomId || '------';
              let img = resolveDashRoomImage(r);
              let safeRoomId = escapeDashHtml(r.roomId || r.roomPin);
              let safeTitle = escapeDashHtml(r.title || 'Tài sản đấu giá');
              let roomHref = 'live-room.html?room=' + encodeURIComponent(r.roomPin || r.roomId);

              return `
                <article class="dash-won-card" data-won-room-id="${safeRoomId}">
                  <div class="dash-won-card__thumb-wrap">
                    <img src="${img}" class="dash-won-card__thumb" alt="${safeTitle}" onerror="if (window.handleImgError) window.handleImgError(this, '${safeTitle.replace(/'/g, '')}', 'Tài sản');" />
                  </div>

                  <div class="dash-won-card__info">
                    <div class="dash-won-card__title-row">
                      <h4 class="dash-won-card__title" title="${safeTitle}">${safeTitle}</h4>
                      <span class="dash-won-badge">Đã thắng</span>
                    </div>
                    <div class="dash-won-card__ids font-mono">LOT #${escapeDashHtml(lotCode)} &middot; PIN #${escapeDashHtml(pinCode)}</div>
                  </div>

                  <div class="dash-won-card__price-block">
                    <span class="dash-won-card__price-label">Giá gõ búa</span>
                    <div class="dash-won-card__price font-mono">${formatDashMoney(hammerVal)}</div>
                  </div>

                  <div class="dash-won-card__progress" aria-label="Tiến trình giao dịch">
                    <div class="dash-won-progress-heading">Tiến trình giao dịch</div>
                    <div class="dash-won-progress-pills">
                      <span class="dash-won-pill ${isPaid ? 'dash-won-pill--done' : 'dash-won-pill--pending'}">${isPaid ? 'Đã tất toán' : 'Chờ tất toán 85%'}</span>
                      <span class="dash-won-pill ${isPaid ? 'dash-won-pill--done' : 'dash-won-pill--muted'}">${isPaid ? 'Đã cấp chứng thư' : 'Chưa cấp chứng thư'}</span>
                    </div>
                    <div class="dash-won-progress-steps">
                      <div class="dash-won-step">
                        <span class="dash-won-step__left">${isPaid ? checkCircleSvg : pendingCircleSvg}<span>${isPaid ? 'Thanh toán hoàn tất' : 'Chờ tất toán phần còn lại'}</span></span>
                        <span class="dash-won-step__state ${isPaid ? 'dash-won-step__state--done' : 'dash-won-step__state--pending'}">${isPaid ? 'Hoàn thành' : 'Chờ xử lý'}</span>
                      </div>
                      <div class="dash-won-step">
                        <span class="dash-won-step__left">${isPaid ? checkCircleSvg : pendingCircleSvg}<span>Chứng thư sở hữu</span></span>
                        <span class="dash-won-step__state ${isPaid ? 'dash-won-step__state--done' : 'dash-won-step__state--muted'}">${isPaid ? 'Đã cấp' : 'Chưa cấp'}</span>
                      </div>
                    </div>
                  </div>

                  <div class="dash-won-card__actions">
                    ${isPaid ? `
                      <button type="button" class="dash-won-cta" data-open-won-detail="${safeRoomId}">
                        <span class="dash-won-cta__label-desktop">Chi tiết</span>
                        <span class="dash-won-cta__label-mobile">Xem chi tiết giao dịch</span>
                        ${arrowRightSvg}
                      </button>
                    ` : `
                      <button type="button" class="btn btn-primary dash-won-cta dash-won-cta--pay" onclick="window.executePaySettlement('${safeRoomId}')">
                        <span>Thanh toán ngay</span>
                      </button>
                    `}
                    <a href="${roomHref}" class="dash-won-secondary-link">Xem lại phòng</a>
                  </div>
                </article>
              `;
            }).join('');
          }
          if (typeof mobileDashNav !== 'undefined') mobileDashNav.sync();
        }

        // 8. Vault Inventory
        let vaultItems = store.getUserInventory ? store.getUserInventory() : [];
        let vaultGrid = document.getElementById('dash-vault-grid');
        if (vaultGrid) {
          if (!vaultItems || vaultItems.length === 0) {
            vaultGrid.innerHTML = renderDashEmptyState({
              fullGrid: true,
              iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"></rect><circle cx="12" cy="12" r="3"></circle><path d="M12 9v-1"></path><path d="M12 16v-1"></path></svg>',
              title: 'Kho đồ cá nhân của bạn đang trống',
              desc: 'Các kiệt tác bạn thắng đấu giá và hoàn tất thanh toán sẽ được lưu ký tại đây để quản lý hoặc niêm yết bán lại.',
              ctaHref: 'auctions.html',
              ctaLabel: 'Khám Phá Các Phiên Đang Mở'
            });
          } else {
            vaultGrid.innerHTML = vaultItems.map(function(item) {
              let hasActiveResell = Boolean(item.activeResellRoomId);
              let activePin = item.activeResellPin || item.activeResellRoomId || '';
              let activeStatusLabel = item.activeResellStatus === 'LIVE'
                ? 'Đang mở sàn'
                : (item.activeResellStatus === 'PENDING_APPROVAL' ? 'Chờ duyệt' : 'Đang chờ mở');
              let activeBadgeMod = item.activeResellStatus === 'LIVE'
                ? 'dash-vault-status-badge--live'
                : (item.activeResellStatus === 'PENDING_APPROVAL' ? 'dash-vault-status-badge--pending' : 'dash-vault-status-badge--waiting');
              let safeItemId = escapeDashHtml(item.roomId || item.lotId || item.id);
              let safeTitle = escapeDashHtml(item.title || 'Tài sản đấu giá');
              let safeCat = escapeDashHtml(resolveCategoryDisplayName(item.category, item.categoryName, store.getCategories ? store.getCategories() : []));
              let activeRoomHref = 'live-room.html?room=' + encodeURIComponent(activePin);

              return `
                <div class="dash-vault-card" style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);padding:18px;display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <div class="dash-vault-img-wrap">
                      <img src="${resolveDashRoomImage(item)}" style="width:100%;height:160px;object-fit:cover;border-radius:6px;border:1px solid var(--border-color);display:block;" alt="${safeTitle}"/>
                      ${hasActiveResell ? `
                        <span class="dash-vault-status-badge ${activeBadgeMod}">
                          <span class="dash-vault-status-dot" aria-hidden="true"></span>
                          <span>${activeStatusLabel}</span>
                        </span>
                      ` : ''}
                    </div>
                    <div style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">${safeCat}</div>
                    <h4 style="font-size:0.95rem;font-weight:700;color:var(--text-primary);margin:4px 0 8px 0;line-height:1.35;">${safeTitle}</h4>
                    <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:14px;">
                      Định giá sở hữu: <strong class="font-mono dash-vault-price">${formatDashMoney(Number(item.acquiredPrice ?? item.estimatedValue ?? 0))}</strong>
                    </div>
                  </div>
                  ${hasActiveResell ? `
                    <div class="dash-vault-actions">
                      <button type="button" class="dash-vault-btn-locked" disabled aria-disabled="true">
                        <svg viewBox="0 0 24 24" style="width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                        <span>Đang niêm yết trên sàn</span>
                      </button>
                      <a href="${activeRoomHref}" class="dash-vault-room-link">
                        <span>Xem phiên #${escapeDashHtml(activePin)} &rarr;</span>
                      </a>
                    </div>
                  ` : `
                    <button type="button" class="btn btn-primary" onclick="window.executeResell('${safeItemId}', false)" style="font-size:0.78rem;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;">
                      <svg viewBox="0 0 24 24" style="width:14px;height:14px;"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
                      <span>Đưa Lên Đấu Giá Lại (Resell)</span>
                    </button>
                  `}
                </div>
              `;
            }).join('');
          }
        }

        // 9. Listed lots (Seller Flat 5-Column Ledger Table + 3-Row Header)
        let listedLots = store.getUserListedLots ? store.getUserListedLots() : [];
        let listedTbody = document.getElementById('dash-listed-tbody');
        if (listedTbody) {
          let formatCompactSummaryVnd = function(val) {
            let n = Number(val) || 0;
            if (n <= 0) return '0\u00A0₫';
            if (n >= 1000000000) {
              let ty = (n / 1000000000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
              return ty + '\u00A0Tỷ\u00A0₫';
            }
            if (n >= 1000000) {
              let tr = (n / 1000000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
              return tr + '\u00A0Tr\u00A0₫';
            }
            return formatDashMoney(n);
          };

          let classifiedListed = listedLots.map(function(r) {
            let effStatus = (typeof getLotStatus === 'function') ? getLotStatus(r) : r.status;
            let bidsForRoom = store.getBids ? (store.getBids(r.roomId) || []) : [];
            let bidsCount = bidsForRoom.length;
            let isPending = r.status === 'PENDING_APPROVAL';
            let isRejected = r.status === 'REJECTED';
            let isLive = !isPending && !isRejected && effStatus === 'LIVE';
            let isWaiting = !isPending && !isRejected && effStatus === 'WAITING';
            let isEnded = !isPending && !isRejected && effStatus === 'ENDED';
            let isSold = isEnded &&
              r.settleOutcome !== 'NO_BIDS' &&
              r.settleOutcome !== 'CANCELLED' &&
              r.settleOutcome !== 'PAYMENT_DEFAULT' &&
              Boolean(r.winnerUid || r.leaderUid || r.settleOutcome === 'SOLD');
            let isUnsold = isEnded && !isSold;
            let startPrice = Number(r.startPrice) || 0;
            let effectivePrice = isSold
              ? Number(r.finalPrice || r.currentPrice || startPrice)
              : (bidsCount > 0 ? Number(r.currentPrice || startPrice) : 0);

            return {
              room: r,
              bidsCount: bidsCount,
              isPending: isPending,
              isRejected: isRejected,
              isLive: isLive,
              isWaiting: isWaiting,
              isSold: isSold,
              isUnsold: isUnsold,
              startPrice: startPrice,
              effectivePrice: effectivePrice
            };
          });

          // Summary Row 3 metrics (always reflect seller's total sold & pending settlement)
          let totalSoldRevenue = classifiedListed.reduce(function(sum, item) {
            return item.isSold && item.room.isFullyPaid !== false ? sum + item.effectivePrice : sum;
          }, 0);
          let totalPendingSettle = classifiedListed.reduce(function(sum, item) {
            return item.isSold && item.room.isFullyPaid === false ? sum + item.effectivePrice : sum;
          }, 0);

          let allTabCountEl = document.getElementById('dash-listed-tab-all-count');
          if (allTabCountEl) allTabCountEl.textContent = String(classifiedListed.length);
          let revEl = document.getElementById('dash-listed-revenue');
          if (revEl) {
            revEl.textContent = formatCompactSummaryVnd(totalSoldRevenue);
            revEl.title = formatDashMoney(totalSoldRevenue);
          }
          let pendEl = document.getElementById('dash-listed-pending-settle');
          if (pendEl) {
            pendEl.textContent = formatCompactSummaryVnd(totalPendingSettle);
            pendEl.title = formatDashMoney(totalPendingSettle);
            pendEl.classList.toggle('dash-listed-summary__val--amber', totalPendingSettle > 0);
            pendEl.classList.toggle('dash-listed-summary__val--muted', totalPendingSettle <= 0);
          }

          let filteredListed = classifiedListed.filter(function(item) {
            if (activeListedFilter === 'LIVE') return item.isLive;
            if (activeListedFilter === 'PENDING') return item.isPending;
            if (activeListedFilter === 'SOLD') return item.isSold;
            if (activeListedFilter === 'UNSOLD') return item.isUnsold;
            return true;
          });

          let listedCountEl = document.getElementById('dash-listed-total-count');
          if (listedCountEl) {
            listedCountEl.textContent = filteredListed.length + ' phiên đăng bán';
          }

          if (filteredListed.length === 0) {
            let listedEmptyTitle = activeListedFilter === 'ALL'
              ? 'Bạn chưa đăng bán phiên đấu giá nào'
              : 'Không có phiên nào thuộc trạng thái này';
            let listedEmptyDesc = activeListedFilter === 'ALL'
              ? 'Hiện vật sau khi niêm yết sẽ được thẩm định và mở sàn trực tiếp đến các nhà sưu tầm.'
              : 'Hãy chuyển sang tab "Tất cả" để xem toàn bộ danh sách các phiên tài sản bạn đã đăng bán.';
            listedTbody.innerHTML = '<tr><td colspan="5" class="dash-tx-empty-cell">' + renderDashEmptyState({
              iconSvg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>',
              title: listedEmptyTitle,
              desc: listedEmptyDesc
            }) + '</td></tr>';
          } else {
            listedTbody.innerHTML = filteredListed.map(function(item) {
              let r = item.room;
              let pinDisplay = r.roomPin || r.roomId || '------';
              let safeTitle = escapeDashHtml(r.title || 'Tài sản đấu giá');
              let safeRoomId = escapeDashHtml(r.roomId || r.roomPin);
              let roomHref = 'live-room.html?room=' + encodeURIComponent(r.roomPin || r.roomId);
              let img = resolveDashRoomImage(r);

              // Column 3: Current / Final Price + optional +X,X% growth or "Chưa có lượt đấu"
              let currentPriceHtml = '';
              if (item.effectivePrice > 0) {
                let growthHtml = '';
                if (item.startPrice > 0 && item.effectivePrice > item.startPrice) {
                  let pct = ((item.effectivePrice - item.startPrice) / item.startPrice) * 100;
                  let pctStr = '+' + pct.toFixed(1).replace(/\.0$/, '').replace('.', ',') + '%';
                  growthHtml = '<div class="dash-listed-growth">' + pctStr + '</div>';
                }
                currentPriceHtml = '<div class="dash-listed-final-price font-mono">' + formatDashMoney(item.effectivePrice) + '</div>' + growthHtml;
              } else {
                currentPriceHtml = '<span class="dash-listed-no-bids">Chưa có lượt đấu</span>';
              }

              // Column 4: Semantic Status (distinct outcome instead of generic "ĐÃ KẾT THÚC")
              let statusHtml = '';
              if (item.isLive) {
                statusHtml = '<div class="dash-listed-status dash-listed-status--live"><span class="dash-listed-dot dash-listed-dot--live" aria-hidden="true"></span><span>Đang mở</span></div>';
              } else if (item.isPending) {
                statusHtml = '<div class="dash-listed-status dash-listed-status--pending"><span class="dash-listed-dot dash-listed-dot--pending" aria-hidden="true"></span><span>Chờ duyệt</span></div>';
              } else if (item.isWaiting) {
                statusHtml = '<div class="dash-listed-status dash-listed-status--waiting"><span class="dash-listed-dot dash-listed-dot--waiting" aria-hidden="true"></span><span>Chờ khai mạc</span></div>';
              } else if (item.isSold) {
                let payoutSub = r.isFullyPaid === false ? 'Chờ tất toán' : 'Đã giải ngân';
                statusHtml = '<div class="dash-listed-status dash-listed-status--sold"><span class="dash-listed-dot dash-listed-dot--sold" aria-hidden="true"></span><span>Đã bán</span></div>' +
                  '<div class="dash-listed-status-sub">' + payoutSub + '</div>';
              } else if (item.isRejected) {
                statusHtml = '<div class="dash-listed-status dash-listed-status--rejected" title="' + escapeDashHtml(r.rejectionReason || '') + '"><span class="dash-listed-dot dash-listed-dot--rejected" aria-hidden="true"></span><span>Bị từ chối</span></div>';
              } else {
                let unsoldLabel = r.settleOutcome === 'CANCELLED' ? 'Phiên đã hủy' : 'Không có người mua';
                statusHtml = '<div class="dash-listed-status dash-listed-status--unsold"><span class="dash-listed-dot dash-listed-dot--unsold" aria-hidden="true"></span><span>' + unsoldLabel + '</span></div>';
              }

              // Column 5: Contextual Lightweight Action
              let actionHtml = '';
              if (item.isUnsold) {
                let activeRelist = store.getActiveResellForRoom ? store.getActiveResellForRoom(r.roomId) : null;
                let alreadyRelistSold = store.isRoomRelistSold ? store.isRoomRelistSold(r.roomId) : false;
                if (activeRelist) {
                  let activeRelistPin = activeRelist.roomPin || activeRelist.roomId;
                  actionHtml = '<a href="live-room.html?room=' + encodeURIComponent(activeRelistPin) + '" class="dash-listed-ghost-link" title="Phiên tái niêm yết #' + escapeDashHtml(activeRelistPin) + ' đang mở trên sàn">Đang mở lại &rarr;</a>';
                } else if (alreadyRelistSold) {
                  actionHtml = '<a href="' + roomHref + '" class="dash-listed-ghost-link">Xem phiên &rarr;</a>';
                } else {
                  actionHtml = '<button type="button" class="dash-listed-relist-btn" onclick="window.executeResell(\'' + safeRoomId + '\', true)">Tái niêm yết</button>';
                }
              } else if (item.isRejected) {
                actionHtml = '<a href="seller-studio.html?edit=' + encodeURIComponent(r.roomId) + '" class="dash-listed-ghost-link dash-listed-ghost-link--danger">Chỉnh sửa &rarr;</a>';
              } else {
                actionHtml = '<a href="' + roomHref + '" class="dash-listed-ghost-link">Xem phiên &rarr;</a>';
              }

              let subMetaLine = '<span class="font-mono">#' + escapeDashHtml(pinDisplay) + '</span> &bull; ' + item.bidsCount + ' lượt đấu';

              return `
                <tr class="dash-listed-tr">
                  <td class="dash-listed-td dash-listed-td--asset">
                    <div class="dash-listed-asset">
                      <img src="${img}" class="dash-listed-thumb" alt="${safeTitle}" onerror="if (window.handleImgError) window.handleImgError(this, '${safeTitle.replace(/'/g, '')}', 'Tài sản');" />
                      <div class="dash-listed-asset__copy">
                        <a href="${roomHref}" class="dash-listed-asset__title" title="${safeTitle}">${safeTitle}</a>
                        <div class="dash-listed-asset__meta">${subMetaLine}</div>
                      </div>
                    </div>
                  </td>
                  <td class="dash-listed-td dash-listed-td--start">
                    <span class="dash-listed-start-price font-mono">${formatDashMoney(item.startPrice)}</span>
                  </td>
                  <td class="dash-listed-td dash-listed-td--current">
                    ${currentPriceHtml}
                  </td>
                  <td class="dash-listed-td dash-listed-td--status">
                    ${statusHtml}
                  </td>
                  <td class="dash-listed-td dash-listed-td--action">
                    ${actionHtml}
                  </td>
                </tr>
              `;
            }).join('');
          }
        }
      }

      // 3-Zone Won Lot Transaction Detail Modal (Screenshot 3 Layout)
      function closeWonDetailModal() {
        let modal = document.getElementById('modal-won-tx-detail');
        if (!modal) return;
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
      }

      function openWonDetailModal(roomId) {
        let modal = document.getElementById('modal-won-tx-detail');
        let body = document.getElementById('won-detail-body');
        let r = store.getRoom ? store.getRoom(roomId) : null;
        let user = store.getCurrentUser ? store.getCurrentUser() : null;
        if (!modal || !body || !r) return;

        let esc = function(v) {
          return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        };
        let fmtMoney = function(v) {
          return String(store.formatCurrency(v)).replace(/\s+₫$/, '\u00A0₫');
        };

        let isPaid = r.isFullyPaid === true;
        let hammerVal = Number(r.finalPrice || r.currentPrice || r.startPrice || 0);
        let userDeps = (store.getDeposits ? store.getDeposits() : []).filter(function(d) {
          return d && user && d.uid === user.uid && (d.roomId === r.roomId || d.roomPin === r.roomPin);
        });
        let depAmt = userDeps.length
          ? Number(userDeps[0].amount || 0)
          : (Number(r.depositAmount) || Math.round((Number(r.startPrice) || 0) * 0.15));
        let remainingAmt = Math.max(0, hammerVal - depAmt);
        let lotCode = r.lotNumber || (r.roomPin ? String(r.roomPin).slice(0, 3) : '---');
        let pinCode = r.roomPin || r.roomId || '------';
        let certNo = (r.appraisal && r.appraisal.certNo) ? r.appraisal.certNo : ('AE-CERT-' + pinCode);
        let settledTimeStr = r.settledAt
          ? new Date(r.settledAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })
          : 'Đã ghi nhận';
        let img = resolveDashRoomImage(r);

        let checkIcon = '<svg class="dash-won-step-icon dash-won-step-icon--done" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="9 12 11 14 15 10"></polyline></svg>';
        let pendingIcon = '<svg class="dash-won-step-icon dash-won-step-icon--pending" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>';
        let roomHref = 'live-room.html?room=' + encodeURIComponent(r.roomPin || r.roomId);

        body.innerHTML = `
          <div class="dash-won-modal-zone dash-won-modal-zone--top">
            <img src="${img}" class="dash-won-modal-thumb" alt="${esc(r.title)}" onerror="if (window.handleImgError) window.handleImgError(this, '${esc(r.title).replace(/'/g, '')}', 'Tài sản');" />
            <div class="dash-won-modal-hero">
              <div class="dash-won-card__title-row">
                <h3 class="dash-won-modal-title" id="won-detail-title">${esc(r.title)}</h3>
                <span class="dash-won-badge">Đã thắng</span>
              </div>
              <div class="dash-won-card__ids font-mono">LOT #${esc(lotCode)} &middot; PIN #${esc(pinCode)}</div>
              <div class="dash-won-modal-price-label">Giá gõ búa</div>
              <div class="dash-won-modal-price font-mono">${fmtMoney(hammerVal)}</div>
            </div>
          </div>

          <div class="dash-won-modal-zone dash-won-modal-zone--progress">
            <div class="dash-won-modal-section-title">Tiến trình giao dịch</div>
            <div class="dash-won-modal-steps">
              <div class="dash-won-step">
                <span class="dash-won-step__left">${isPaid ? checkIcon : pendingIcon}<span>${isPaid ? 'Thanh toán hoàn tất' : 'Chờ tất toán phần còn lại'}</span></span>
                <span class="dash-won-step__state ${isPaid ? 'dash-won-step__state--done' : 'dash-won-step__state--pending'}">${isPaid ? 'Hoàn thành' : 'Chờ xử lý'}</span>
              </div>
              <div class="dash-won-step">
                <span class="dash-won-step__left">${isPaid ? checkIcon : pendingIcon}<span>Chứng thư sở hữu</span></span>
                <span class="dash-won-step__state ${isPaid ? 'dash-won-step__state--done' : 'dash-won-step__state--muted'}">${isPaid ? 'Đã cấp' : 'Chưa cấp'}</span>
              </div>
            </div>

            <div class="dash-won-modal-breakdown">
              <div class="dash-won-modal-kv">
                <span>Khấu trừ tiền cọc ký quỹ (15%)</span>
                <strong class="font-mono">${fmtMoney(depAmt)}</strong>
              </div>
              <div class="dash-won-modal-kv">
                <span>Thanh toán bổ sung từ ví khả dụng</span>
                <strong class="font-mono">${fmtMoney(remainingAmt)}</strong>
              </div>
              <div class="dash-won-modal-kv">
                <span>Mã chứng thư lưu ký</span>
                <strong class="font-mono">${esc(certNo)}</strong>
              </div>
              <div class="dash-won-modal-kv">
                <span>Thời điểm chốt phiên</span>
                <span class="font-mono">${esc(settledTimeStr)}</span>
              </div>
            </div>
          </div>

          <div class="dash-won-modal-zone dash-won-modal-zone--footer">
            <span class="dash-won-modal-lot-ref">Phiên đấu giá #${esc(lotCode)}</span>
            <div class="dash-won-modal-footer-actions">
              <a href="${roomHref}" class="dash-won-secondary-link">Xem lại phòng</a>
              ${isPaid ? `
                <button type="button" class="dash-won-cta" id="btn-won-detail-vault">
                  <span>Mở Kho Đồ (Vault)</span>
                  <svg class="dash-won-cta-arrow" viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                </button>
              ` : `
                <button type="button" class="btn btn-primary dash-won-cta dash-won-cta--pay" id="btn-won-detail-pay">
                  <span>Thanh toán ngay</span>
                </button>
              `}
            </div>
          </div>
        `;

        let vaultBtn = document.getElementById('btn-won-detail-vault');
        if (vaultBtn) {
          vaultBtn.addEventListener('click', function() {
            closeWonDetailModal();
            switchTab('tab-vault');
          });
        }
        let payBtn = document.getElementById('btn-won-detail-pay');
        if (payBtn) {
          payBtn.addEventListener('click', function() {
            closeWonDetailModal();
            window.executePaySettlement(r.roomId);
          });
        }

        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
      }

      document.addEventListener('click', function(ev) {
        let detailTrigger = ev.target.closest && ev.target.closest('[data-open-won-detail]');
        if (detailTrigger) {
          ev.preventDefault();
          openWonDetailModal(detailTrigger.getAttribute('data-open-won-detail'));
          return;
        }
        if (ev.target && ev.target.id === 'modal-won-tx-detail') {
          closeWonDetailModal();
        }
        if (ev.target && ev.target.id === 'modal-resell-config') {
          closeResellModal();
        }
      });

      let closeWonBtn = document.getElementById('btn-close-won-detail');
      if (closeWonBtn) closeWonBtn.addEventListener('click', closeWonDetailModal);
      document.addEventListener('keydown', function(ev) {
        if (ev.key === 'Escape') {
          closeWonDetailModal();
          closeResellModal();
        }
      });

      window.toggleDashboardWatchlist = function(roomId) {
        store.toggleWatchlist(roomId);
        updateDashboardData();
        if (window.renderHeader) window.renderHeader();
      };

      
      function reportProfileResult(result, successMessage) {
        if (result.success && window.renderHeader) window.renderHeader();
        showToast(
          result.success ? 'Đã lưu hồ sơ' : 'Chưa lưu hồ sơ',
          result.success ? successMessage : result.message,
          result.success ? 'success' : 'error'
        );
      }

      window.handleAvatarUpload = async function(event) {
        let input = event.target;
        let file = input.files[0];
        let accountUid = store.getCurrentUser()?.uid;
        if (!file) return;
        input.disabled = true;
        let bitmap;
        try {
          if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
            throw new Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB.');
          }
          bitmap = await createImageBitmap(file);
          let crop = Math.min(bitmap.width, bitmap.height);
          let canvas = document.createElement('canvas');
          canvas.width = canvas.height = Math.min(256, crop);
          canvas.getContext('2d').drawImage(
            bitmap, (bitmap.width - crop) / 2, (bitmap.height - crop) / 2,
            crop, crop, 0, 0, canvas.width, canvas.height
          );
          if (store.getCurrentUser()?.uid !== accountUid) {
            throw new Error('Tài khoản đã thay đổi. Hãy chọn lại ảnh.');
          }
          window.selectPresetAvatar(canvas.toDataURL('image/webp', 0.85));
        } catch (error) {
          showToast('Chưa lưu ảnh', error.message || 'Không đọc được ảnh này.', 'error');
        } finally {
          bitmap?.close();
          input.value = '';
          input.disabled = false;
        }
      };

      window.selectPresetAvatar = function(url) {
        reportProfileResult(store.updateProfile({ avatar: url }), 'Ảnh đại diện đã được cập nhật.');
      };

      window.saveUserProfile = function(event) {
        event.preventDefault();
        reportProfileResult(store.updateProfile({
          fullName: document.getElementById('prof-input-name').value,
          email: document.getElementById('prof-input-email').value,
          address: document.getElementById('prof-input-address').value
        }), 'Thông tin liên hệ đã được cập nhật.');
      };

      window.signInWithAnotherAccount = function() {
        store.logout();
        window.location.assign('login.html');
      };

      window.executePaySettlement = async function(roomId) {
        const ok = await showConfirmModal({
          title: 'Xác nhận tất toán phiên thắng',
          message: 'Xác nhận thanh toán số tiền còn lại cho phiên đấu giá này từ ví khả dụng?',
          confirmText: 'Thanh toán ngay',
          cancelText: 'Hủy bỏ',
          variant: 'primary'
        });
        if (ok) {
          let res = store.paySettlement(roomId);
          if (res.success) {
            updateDashboardData();
            showToast('Thanh toán thành công', 'Đã hoàn tất tất toán phiên đấu giá.', 'success');
          } else {
            showToast('Thanh toán thất bại', (res && res.message) || 'Không thể thanh toán.', 'error');
          }
        }
      };

      // =========================================================================
      // RESELL / RELIST QUICK CONFIGURATION MODAL (HƯỚNG 1)
      // =========================================================================
      let resellSubmitting = false;

      function setResellFieldErr(inputEl, errEl, message) {
        if (inputEl) inputEl.classList.toggle('is-invalid', Boolean(message));
        if (errEl) {
          errEl.textContent = message || '';
          errEl.hidden = !message;
        }
      }

      function formatDurationShortVi(totalSecs) {
        let sec = Math.max(0, Math.round(Number(totalSecs) || 0));
        let h = Math.floor(sec / 3600);
        let m = Math.floor((sec % 3600) / 60);
        let s = sec % 60;
        let parts = [];
        if (h > 0) parts.push(h + ' giờ');
        if (m > 0 || (h > 0 && s > 0)) parts.push(m + ' phút');
        if (s > 0 || parts.length === 0) parts.push(s + ' giây');
        return 'Tổng: ' + parts.join(' ');
      }

      function syncResellDurationPresets(h, m, s) {
        let total = (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
        document.querySelectorAll('#resell-duration-presets .dash-resell-preset').forEach(function(btn) {
          let ph = Number(btn.getAttribute('data-h')) || 0;
          let pm = Number(btn.getAttribute('data-m')) || 0;
          let ps = Number(btn.getAttribute('data-s')) || 0;
          btn.classList.toggle('active', (ph * 3600 + pm * 60 + ps) === total);
        });
      }

      function refreshResellPreviews() {
        let startInput = document.getElementById('resell-start-price');
        let stepInput = document.getElementById('resell-step-price');
        let hInput = document.getElementById('resell-dur-hours');
        let mInput = document.getElementById('resell-dur-minutes');
        let sInput = document.getElementById('resell-dur-seconds');
        let startReadout = document.getElementById('resell-start-readout');
        let stepReadout = document.getElementById('resell-step-readout');
        let depPreview = document.getElementById('resell-deposit-preview');
        let durTotal = document.getElementById('resell-dur-total');

        let pricing = computeSafeAuctionPricing(
          startInput ? startInput.value : '',
          stepInput ? stepInput.value : ''
        );
        if (startReadout) startReadout.textContent = formatCurrency(pricing.safeStartPrice);
        if (stepReadout) stepReadout.textContent = '+' + formatCurrency(pricing.safeStepPrice) + ' mỗi bước';
        if (depPreview) depPreview.textContent = formatCurrency(pricing.depositAmount);

        let h = Number(hInput ? hInput.value : 0) || 0;
        let m = Number(mInput ? mInput.value : 0) || 0;
        let s = Number(sInput ? sInput.value : 0) || 0;
        let durRes = validateDurationFields(
          hInput ? hInput.value : '0',
          mInput ? mInput.value : '0',
          sInput ? sInput.value : '0',
          Boolean((hInput && hInput.validity && hInput.validity.badInput) || (mInput && mInput.validity && mInput.validity.badInput) || (sInput && sInput.validity && sInput.validity.badInput))
        );
        if (durTotal) {
          durTotal.textContent = durRes.valid ? formatDurationShortVi(durRes.totalSeconds) : 'Thời lượng không hợp lệ';
        }
        syncResellDurationPresets(h, m, s);
      }

      function validateResellFormUI() {
        let startInput = document.getElementById('resell-start-price');
        let stepInput = document.getElementById('resell-step-price');
        let hInput = document.getElementById('resell-dur-hours');
        let mInput = document.getElementById('resell-dur-minutes');
        let sInput = document.getElementById('resell-dur-seconds');

        let startRes = validateStartPrice(startInput ? startInput.value : '');
        let stepRes = validateStepPrice(stepInput ? stepInput.value : '', startRes);
        let durBad = Boolean(
          (hInput && hInput.validity && hInput.validity.badInput) ||
          (mInput && mInput.validity && mInput.validity.badInput) ||
          (sInput && sInput.validity && sInput.validity.badInput)
        );
        let durRes = validateDurationFields(
          hInput ? hInput.value : '0',
          mInput ? mInput.value : '0',
          sInput ? sInput.value : '0',
          durBad
        );

        setResellFieldErr(startInput, document.getElementById('error-resell-start-price'), startRes.valid ? '' : startRes.message);
        setResellFieldErr(stepInput, document.getElementById('error-resell-step-price'), stepRes.valid ? '' : stepRes.message);
        let durErrEl = document.getElementById('error-resell-duration');
        if (durErrEl) {
          durErrEl.textContent = durRes.valid ? '' : durRes.message;
          durErrEl.hidden = durRes.valid;
        }
        [hInput, mInput, sInput].forEach(function(el) {
          if (el) el.classList.toggle('is-invalid', !durRes.valid);
        });

        return {
          valid: startRes.valid && stepRes.valid && durRes.valid,
          startPrice: startRes.value,
          stepPrice: stepRes.value,
          durationSeconds: durRes.totalSeconds
        };
      }

      function closeResellModal() {
        let modal = document.getElementById('modal-resell-config');
        if (!modal) return;
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        resellSubmitting = false;
        let submitBtn = document.getElementById('btn-submit-resell-modal');
        if (submitBtn) submitBtn.disabled = false;
      }

      function openResellModal(lotId, isRelistUnsold) {
        let room = store.getRoom ? store.getRoom(lotId) : null;
        if (!room) {
          showToast('Không tìm thấy tài sản', 'Vật phẩm này không còn tồn tại trên hệ thống.', 'error');
          return;
        }

        let activeResell = store.getActiveResellForRoom ? store.getActiveResellForRoom(room.roomId) : null;
        if (activeResell) {
          showToast(
            'Tài sản đang được niêm yết',
            'Phiên #' + (activeResell.roomPin || activeResell.roomId) + ' đang mở trên sàn, không thể đăng bán lại trùng lặp.',
            'warning',
            4500
          );
          updateDashboardData();
          return;
        }

        let modal = document.getElementById('modal-resell-config');
        if (!modal) return;

        let isUnsold = Boolean(isRelistUnsold);
        let baseTitle = String(room.title || 'Tài sản đấu giá').replace(/^(\[Tái Niêm Yết\]\s*)+/, '');
        let basePrice = Number(room.finalPrice || room.currentPrice || room.startPrice || 100000);
        let defaultStart = isUnsold
          ? Math.max(100000, Number(room.startPrice) || 100000)
          : Math.max(100000, Math.round(basePrice * 1.05));
        let defaultStep = Number(room.stepPrice) || Math.max(10000, Math.round(defaultStart * 0.05));
        let maxStep = Math.max(10000, Math.floor(defaultStart * 0.5));
        if (defaultStep > maxStep) defaultStep = maxStep;
        if (defaultStep < 10000) defaultStep = 10000;

        let defaultSecs = (Number(room.durationSeconds) >= 60)
          ? Math.min(86400, Math.round(Number(room.durationSeconds)))
          : Math.min(86400, Math.max(60, Math.round((Number(room.durationMinutes) || 30) * 60)));
        let dh = Math.floor(defaultSecs / 3600);
        let dm = Math.floor((defaultSecs % 3600) / 60);
        let ds = defaultSecs % 60;

        let titleEl = document.getElementById('resell-modal-title');
        let subEl = document.getElementById('resell-modal-subtitle');
        let submitBtn = document.getElementById('btn-submit-resell-modal');
        if (titleEl) titleEl.textContent = isUnsold ? 'Tái niêm yết phiên đấu giá' : 'Thiết lập phiên đấu giá lại (Resell)';
        if (subEl) {
          subEl.textContent = isUnsold
            ? 'Điều chỉnh giá khởi điểm, bước giá và thời lượng phù hợp trước khi mở lại phiên này.'
            : 'Thông tin hiện vật và chứng thư thẩm định được giữ nguyên. Tùy chỉnh giá khởi điểm, bước giá và thời lượng trước khi đưa lên sàn.';
        }
        if (submitBtn) {
          submitBtn.textContent = isUnsold ? 'Xác nhận tái niêm yết' : 'Xác nhận đưa lên sàn';
          submitBtn.disabled = false;
        }

        let thumbEl = document.getElementById('resell-asset-thumb');
        if (thumbEl) {
          thumbEl.src = resolveDashRoomImage(room);
          thumbEl.alt = baseTitle;
        }
        let catEl = document.getElementById('resell-asset-cat');
        if (catEl) {
          catEl.textContent = resolveCategoryDisplayName(room.category, room.categoryName, store.getCategories ? store.getCategories() : []);
        }
        let assetTitleEl = document.getElementById('resell-asset-title');
        if (assetTitleEl) assetTitleEl.textContent = baseTitle;
        let refEl = document.getElementById('resell-asset-ref');
        if (refEl) {
          refEl.textContent = isUnsold
            ? ('Giá khởi điểm phiên trước: ' + formatCurrency(Number(room.startPrice) || 0))
            : ('Định giá sở hữu (giá thắng): ' + formatCurrency(basePrice));
        }

        document.getElementById('resell-lot-id').value = room.roomId;
        document.getElementById('resell-is-unsold').value = isUnsold ? 'true' : 'false';
        let startInput = document.getElementById('resell-start-price');
        let stepInput = document.getElementById('resell-step-price');
        let hInput = document.getElementById('resell-dur-hours');
        let mInput = document.getElementById('resell-dur-minutes');
        let sInput = document.getElementById('resell-dur-seconds');
        if (startInput) startInput.value = String(defaultStart);
        if (stepInput) stepInput.value = String(defaultStep);
        if (hInput) hInput.value = String(dh);
        if (mInput) mInput.value = String(dm);
        if (sInput) sInput.value = String(ds);

        setResellFieldErr(startInput, document.getElementById('error-resell-start-price'), '');
        setResellFieldErr(stepInput, document.getElementById('error-resell-step-price'), '');
        let durErrEl = document.getElementById('error-resell-duration');
        if (durErrEl) { durErrEl.textContent = ''; durErrEl.hidden = true; }
        [hInput, mInput, sInput].forEach(function(el) { if (el) el.classList.remove('is-invalid'); });

        refreshResellPreviews();
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        setTimeout(function() { if (startInput) startInput.focus(); }, 50);
      }

      (function bindResellModalControls() {
        let closeBtn = document.getElementById('btn-close-resell-modal');
        let cancelBtn = document.getElementById('btn-cancel-resell-modal');
        let form = document.getElementById('resell-config-form');
        let presetsWrap = document.getElementById('resell-duration-presets');
        if (closeBtn) closeBtn.addEventListener('click', closeResellModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeResellModal);

        ['resell-start-price', 'resell-step-price', 'resell-dur-hours', 'resell-dur-minutes', 'resell-dur-seconds'].forEach(function(id) {
          let el = document.getElementById(id);
          if (!el) return;
          el.addEventListener('input', function() {
            refreshResellPreviews();
            validateResellFormUI();
          });
        });

        if (presetsWrap) {
          presetsWrap.addEventListener('click', function(ev) {
            let btn = ev.target.closest && ev.target.closest('.dash-resell-preset');
            if (!btn) return;
            let hInput = document.getElementById('resell-dur-hours');
            let mInput = document.getElementById('resell-dur-minutes');
            let sInput = document.getElementById('resell-dur-seconds');
            if (hInput) hInput.value = btn.getAttribute('data-h') || '0';
            if (mInput) mInput.value = btn.getAttribute('data-m') || '0';
            if (sInput) sInput.value = btn.getAttribute('data-s') || '0';
            refreshResellPreviews();
            validateResellFormUI();
          });
        }

        if (form) {
          form.addEventListener('submit', function(ev) {
            ev.preventDefault();
            if (resellSubmitting) return;
            let check = validateResellFormUI();
            if (!check.valid) return;

            let lotId = document.getElementById('resell-lot-id')?.value || '';
            let isRelistUnsold = document.getElementById('resell-is-unsold')?.value === 'true';
            let submitBtn = document.getElementById('btn-submit-resell-modal');

            resellSubmitting = true;
            if (submitBtn) submitBtn.disabled = true;

            let res = store.resellLot(lotId, {
              startPrice: check.startPrice,
              stepPrice: check.stepPrice,
              durationSeconds: check.durationSeconds
            });

            if (res && res.success) {
              let resoldRoom = res.newRoom || res.room;
              if (resoldRoom && resoldRoom.roomPin) {
                try {
                  sessionStorage.setItem('AE_HOST_ROOM_' + resoldRoom.roomPin, 'true');
                  localStorage.setItem('AE_HOST_ROOM_' + resoldRoom.roomPin, 'true');
                } catch {}
              }
              closeResellModal();
              activeListedFilter = 'ALL';
              syncListedFilterButtons();
              updateDashboardData();
              switchTab('tab-buy-sell-history');
              showToast(
                isRelistUnsold ? 'Đã tái niêm yết phiên' : 'Đã đăng bán lại',
                resoldRoom && resoldRoom.roomPin
                  ? ('Phiên #' + resoldRoom.roomPin + ' đã được tạo ở trạng thái Chờ Khai Mạc với giá khởi điểm ' + formatCurrency(resoldRoom.startPrice) + '.')
                  : 'Tài sản đã được đưa lên danh sách Phiên Đăng Bán.',
                'success',
                4200,
                'ae-resell-success'
              );
            } else {
              resellSubmitting = false;
              if (submitBtn) submitBtn.disabled = false;
              showToast('Không thể tái niêm yết', (res && res.message) || 'Vui lòng kiểm tra lại thông tin.', 'error');
              updateDashboardData();
            }
          });
        }
      })();

      window.executeResell = function(lotId, isRelistUnsold) {
        openResellModal(lotId, isRelistUnsold);
      };

      updateDashboardData();

      if (store && typeof store.subscribe === 'function') {
        store.subscribe(updateDashboardData);
      }
    })();