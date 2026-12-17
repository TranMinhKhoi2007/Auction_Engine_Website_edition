/**
 * AUCTION ENGINE - PAGE ENTRY: ADMIN
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/admin.css';

import { AureliaApp } from '../core/state.js';
import { showToast, showConfirmModal, copyTextWithFeedback, getLotStatus } from '../core/utils.js';
import { formatCurrency } from '../core/formatters.js';
import { resolveCategoryDisplayName } from '../core/categories.js';
import {
  escapeHtml,
  formatCompactVND,
  computeDashboardAlerts,
  computeAdminAnalytics,
  computeTransactionLedgerSummary,
  buildTrendChartsMarkup,
  formatHumanActivityLogs,
  formatAuditTableEntries,
  queryAuditLogEntries
} from '../core/adminAnalytics.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { initMobileNavSheet, setMenuBadgeCount } from '../components/mobile-nav-sheet.js';
import {
  normalizeCategoryName,
  slugifyCategoryName,
  validateCategoryName,
  validateCategorySlug,
  validateCategoryDesc,
  validateCategoryForm
} from '../utils/category-validation.js';
import { setFieldError, clearContainerValidation } from '../utils/auth-validation.js';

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
        window.location.replace('index.html?modal=auth&redirect=admin.html');
      } else {
        try {
          let u = AureliaApp.getCurrentUser();
          if (u.role !== 'admin' && !u.isAdmin && u.uid !== 'usr-thang-6651' && u.paddleId !== '#PD-6651') {
            window.location.replace('index.html');
          }
        } catch(e) {}
      }
    })();

// =========================================
(function() {
      let store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      // Bảo vệ phân quyền Quản trị viên (Super Admin)
      let currUser = store.getCurrentUser();
      if (!currUser || (!currUser.isAdmin && currUser.role !== 'admin')) {
        if (currUser) window.location.replace('index.html');
        return;
      }

      let mobileAdminNav = initMobileNavSheet({
        layoutSelector: '.admin-layout',
        sidebarSelector: '.admin-sidebar',
        itemSelector: '.admin-menu-item',
        badgeSelector: '.admin-badge',
        sheetTitle: 'Điều Hướng Quản Trị',
        triggerHint: 'Mục quản trị',
      });

      let adminFilters = {
        auctions: 'ALL',
        auctionsSearch: '',
        category: '',
        auctionsDate: 'ALL',
        auctionsSort: 'NEWEST',
        users: 'ALL',
        usersSearch: '',
        compliance: 'UNRESOLVED',
        tx: 'ALL',
        txSearch: '',
        audit: 'ALL'
      };
      let latestFilteredAdminTxs = [];

      function normalizeAdminQuery(val) {
        return String(val || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .replace(/Đ/g, 'd')
          .toLowerCase()
          .trim();
      }

      let openActionMenuRoomId = '';
      function closeRowActionMenu() {
        let menu = document.getElementById('adm-row-action-menu');
        if (menu) {
          menu.hidden = true;
          menu.innerHTML = '';
        }
        document.querySelectorAll('.adm-auc-more-btn[aria-expanded="true"]').forEach(function(btn) {
          btn.setAttribute('aria-expanded', 'false');
        });
        openActionMenuRoomId = '';
      }

      function openRowActionMenu(triggerBtn, roomId) {
        let menu = document.getElementById('adm-row-action-menu');
        if (!menu || !triggerBtn) return;
        if (!menu.hidden && openActionMenuRoomId === roomId) {
          closeRowActionMenu();
          return;
        }
        let room = store.getRoom ? store.getRoom(roomId) : null;
        if (!room) return;
        closeRowActionMenu();

        let items = [];
        if (room.status === 'PENDING_APPROVAL') {
          items.push(
            '<button type="button" class="adm-action-popover__item" role="menuitem" data-auc-menu-reject="' + escapeHtml(room.roomId) + '">' +
              '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>' +
              '<span>Từ chối phiên</span>' +
            '</button>',
            '<div class="adm-action-popover__sep" role="separator"></div>'
          );
        }
        items.push(
          '<button type="button" class="adm-action-popover__item adm-action-popover__item--danger" role="menuitem" data-auc-menu-delete="' + escapeHtml(room.roomId) + '">' +
            '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>' +
            '<span>Xóa phiên</span>' +
          '</button>'
        );

        menu.innerHTML = items.join('');
        menu.hidden = false;
        triggerBtn.setAttribute('aria-expanded', 'true');
        openActionMenuRoomId = room.roomId;

        let rect = triggerBtn.getBoundingClientRect();
        let menuRect = menu.getBoundingClientRect();
        let top = rect.bottom + 6;
        if (top + menuRect.height > window.innerHeight - 12) {
          top = Math.max(12, rect.top - menuRect.height - 6);
        }
        let left = Math.min(window.innerWidth - menuRect.width - 12, Math.max(12, rect.right - menuRect.width));
        menu.style.top = Math.round(top) + 'px';
        menu.style.left = Math.round(left) + 'px';
      }

      document.addEventListener('click', function(ev) {
        let menu = document.getElementById('adm-row-action-menu');
        if (!menu || menu.hidden) return;
        let rejectBtn = ev.target.closest('[data-auc-menu-reject]');
        if (rejectBtn) {
          let rid = rejectBtn.getAttribute('data-auc-menu-reject');
          closeRowActionMenu();
          if (window.openAdminRejectModal) window.openAdminRejectModal(rid);
          return;
        }
        let delBtn = ev.target.closest('[data-auc-menu-delete]');
        if (delBtn) {
          let did = delBtn.getAttribute('data-auc-menu-delete');
          closeRowActionMenu();
          if (window.adminDeleteRoom) window.adminDeleteRoom(did);
          return;
        }
        if (!ev.target.closest('#adm-row-action-menu') && !ev.target.closest('.adm-auc-more-btn')) {
          closeRowActionMenu();
        }
      });

      document.addEventListener('keydown', function(ev) {
        if (ev.key === 'Escape') {
          closeRowActionMenu();
          closeAdminUserLockModal();
        }
      });
      window.addEventListener('resize', closeRowActionMenu);
      window.addEventListener('scroll', closeRowActionMenu, true);

      let LOCK_PRESET_REASONS = [
        'Vi phạm quy chế đặt giá',
        'Bùng thanh toán tất toán',
        'Gian lận / tạo nhiều tài khoản',
        'Yêu cầu tạm khóa từ thành viên'
      ];
      let UNLOCK_PRESET_REASONS = [
        'Đã hoàn tất xác minh bổ sung',
        'Hết thời hạn tạm khóa',
        'Khôi phục theo yêu cầu hỗ trợ'
      ];

      function closeAdminUserLockModal() {
        let modal = document.getElementById('modal-admin-user-lock');
        if (!modal) return;
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        let reasonInput = document.getElementById('adm-user-lock-reason');
        if (reasonInput) setFieldError(reasonInput, '');
      }

      function openAdminUserLockModal(uid) {
        let targetUser = store.getUser ? store.getUser(uid) : (store.getUsers() || []).find(function(u) { return u.uid === uid; });
        let activeAdmin = store.getCurrentUser ? store.getCurrentUser() : null;
        if (!targetUser) return;
        if ((activeAdmin && activeAdmin.uid === targetUser.uid) || targetUser.isAdmin === true || targetUser.role === 'admin') {
          showToast('Không thể thao tác', 'Không thể khóa tài khoản quản trị viên hoặc chính mình.', 'warning');
          return;
        }
        let modal = document.getElementById('modal-admin-user-lock');
        if (!modal) return;
        let isUnlocking = targetUser.isLocked === true;
        document.getElementById('adm-user-lock-uid').value = targetUser.uid;
        document.getElementById('adm-user-lock-mode').value = isUnlocking ? 'unlock' : 'lock';
        let titleEl = document.getElementById('adm-user-lock-title');
        if (titleEl) {
          titleEl.textContent = isUnlocking ? 'Mở khóa tài khoản thành viên' : 'Khóa tài khoản thành viên';
          titleEl.className = 'modal__title ' + (isUnlocking ? 'adm-lock-modal__title--unlock' : 'adm-lock-modal__title--lock');
        }
        let targetEl = document.getElementById('adm-user-lock-target');
        if (targetEl) {
          targetEl.innerHTML =
            '<strong>' + escapeHtml(targetUser.fullName) + '</strong>' +
            '<span class="adm-lock-modal__meta font-mono">' + escapeHtml(targetUser.paddleId || '') + '</span>' +
            '<span class="adm-lock-modal__email">' + escapeHtml(targetUser.email || '') + '</span>';
        }
        let presetsWrap = document.getElementById('adm-user-lock-presets');
        let presets = isUnlocking ? UNLOCK_PRESET_REASONS : LOCK_PRESET_REASONS;
        if (presetsWrap) {
          presetsWrap.innerHTML = presets.map(function(txt) {
            return '<button type="button" class="adm-lock-preset-chip" data-lock-preset="' + escapeHtml(txt) + '">' + escapeHtml(txt) + '</button>';
          }).join('');
        }
        let reasonEl = document.getElementById('adm-user-lock-reason');
        if (reasonEl) {
          reasonEl.value = '';
          reasonEl.placeholder = isUnlocking
            ? 'Nhập lý do mở khóa (sẽ ghi vào Nhật ký hệ thống)...'
            : 'Nhập lý do khóa tài khoản (bắt buộc, sẽ ghi vào Nhật ký hệ thống)...';
          setFieldError(reasonEl, '');
        }
        let submitBtn = document.getElementById('adm-user-lock-submit');
        if (submitBtn) {
          submitBtn.textContent = isUnlocking ? 'Xác nhận mở khóa' : 'Xác nhận khóa';
          submitBtn.className = 'btn ' + (isUnlocking ? 'btn-primary adm-lock-modal__submit--unlock' : 'btn-primary adm-lock-modal__submit--lock');
        }
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        setTimeout(function() { if (reasonEl) reasonEl.focus(); }, 60);
      }

      let userLockModalEl = document.getElementById('modal-admin-user-lock');
      if (userLockModalEl) {
        userLockModalEl.addEventListener('click', function(ev) {
          if (ev.target.closest('[data-close-user-lock]')) {
            closeAdminUserLockModal();
            return;
          }
          let presetBtn = ev.target.closest('[data-lock-preset]');
          if (presetBtn) {
            let reasonInput = document.getElementById('adm-user-lock-reason');
            if (reasonInput) {
              reasonInput.value = presetBtn.getAttribute('data-lock-preset') || '';
              setFieldError(reasonInput, '');
              reasonInput.focus();
            }
          }
        });
      }

      let userLockSubmitBtn = document.getElementById('adm-user-lock-submit');
      if (userLockSubmitBtn) {
        userLockSubmitBtn.addEventListener('click', function() {
          let uid = document.getElementById('adm-user-lock-uid')?.value || '';
          let mode = document.getElementById('adm-user-lock-mode')?.value || 'lock';
          let reasonInput = document.getElementById('adm-user-lock-reason');
          let reason = String(reasonInput ? reasonInput.value : '').trim();
          if (mode === 'lock' && reason.length < 3) {
            setFieldError(reasonInput, 'Vui lòng chọn hoặc nhập lý do khóa tài khoản (tối thiểu 3 ký tự).');
            if (reasonInput) reasonInput.focus();
            return;
          }
          let finalReason = reason || 'Khôi phục quyền truy cập theo yêu cầu quản trị';
          let res = store.toggleUserLock(uid, finalReason);
          if (res && res.success === false) {
            showToast('Không thể cập nhật tài khoản', res.message || 'Thao tác không hợp lệ.', 'error');
            return;
          }
          closeAdminUserLockModal();
          if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
        });
      }

      let aucSearchInput = document.getElementById('adm-auctions-search');
      let aucSearchClear = document.getElementById('adm-auctions-search-clear');
      let aucAdvToggle = document.getElementById('adm-auctions-adv-toggle');
      let aucAdvPanel = document.getElementById('adm-auctions-adv-panel');
      let aucCatSelect = document.getElementById('adm-auctions-cat');
      let aucDateSelect = document.getElementById('adm-auctions-date');
      let aucSortSelect = document.getElementById('adm-auctions-sort');
      let aucResetBtn = document.getElementById('adm-auctions-reset');

      if (aucSearchInput) {
        let aucSearchTimer = null;
        aucSearchInput.addEventListener('input', function() {
          adminFilters.auctionsSearch = aucSearchInput.value;
          if (aucSearchClear) aucSearchClear.hidden = !adminFilters.auctionsSearch.trim();
          clearTimeout(aucSearchTimer);
          aucSearchTimer = setTimeout(function() { window.refreshAdminView(); }, 120);
        });
      }
      if (aucSearchClear) {
        aucSearchClear.addEventListener('click', function() {
          adminFilters.auctionsSearch = '';
          if (aucSearchInput) { aucSearchInput.value = ''; aucSearchInput.focus(); }
          aucSearchClear.hidden = true;
          window.refreshAdminView();
        });
      }
      if (aucAdvToggle && aucAdvPanel) {
        aucAdvToggle.addEventListener('click', function() {
          let willOpen = aucAdvPanel.hidden;
          aucAdvPanel.hidden = !willOpen;
          aucAdvToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
          aucAdvToggle.classList.toggle('is-open', willOpen);
        });
      }
      if (aucCatSelect) {
        aucCatSelect.addEventListener('change', function() {
          adminFilters.category = aucCatSelect.value || '';
          window.refreshAdminView();
        });
      }
      if (aucDateSelect) {
        aucDateSelect.addEventListener('change', function() {
          adminFilters.auctionsDate = aucDateSelect.value || 'ALL';
          window.refreshAdminView();
        });
      }
      if (aucSortSelect) {
        aucSortSelect.addEventListener('change', function() {
          adminFilters.auctionsSort = aucSortSelect.value || 'NEWEST';
          window.refreshAdminView();
        });
      }
      if (aucResetBtn) {
        aucResetBtn.addEventListener('click', function() {
          adminFilters.auctions = 'ALL';
          adminFilters.auctionsSearch = '';
          adminFilters.category = '';
          adminFilters.auctionsDate = 'ALL';
          adminFilters.auctionsSort = 'NEWEST';
          if (aucSearchInput) aucSearchInput.value = '';
          if (aucSearchClear) aucSearchClear.hidden = true;
          if (aucCatSelect) aucCatSelect.value = '';
          if (aucDateSelect) aucDateSelect.value = 'ALL';
          if (aucSortSelect) aucSortSelect.value = 'NEWEST';
          syncFilterChips('adm-auctions-filters', 'ALL');
          window.refreshAdminView();
        });
      }

      let usersSearchInput = document.getElementById('adm-users-search');
      let usersSearchClear = document.getElementById('adm-users-search-clear');
      if (usersSearchInput) {
        let usersSearchTimer = null;
        usersSearchInput.addEventListener('input', function() {
          adminFilters.usersSearch = usersSearchInput.value;
          if (usersSearchClear) usersSearchClear.hidden = !adminFilters.usersSearch.trim();
          clearTimeout(usersSearchTimer);
          usersSearchTimer = setTimeout(function() { window.refreshAdminView(); }, 120);
        });
      }
      if (usersSearchClear) {
        usersSearchClear.addEventListener('click', function() {
          adminFilters.usersSearch = '';
          if (usersSearchInput) { usersSearchInput.value = ''; usersSearchInput.focus(); }
          usersSearchClear.hidden = true;
          window.refreshAdminView();
        });
      }

      let txSearchInput = document.getElementById('adm-tx-search');
      let txSearchClear = document.getElementById('adm-tx-search-clear');
      if (txSearchInput) {
        let txSearchTimer = null;
        txSearchInput.addEventListener('input', function() {
          adminFilters.txSearch = txSearchInput.value;
          if (txSearchClear) txSearchClear.hidden = !adminFilters.txSearch.trim();
          clearTimeout(txSearchTimer);
          txSearchTimer = setTimeout(function() { window.refreshAdminView(); }, 120);
        });
      }
      if (txSearchClear) {
        txSearchClear.addEventListener('click', function() {
          adminFilters.txSearch = '';
          if (txSearchInput) { txSearchInput.value = ''; txSearchInput.focus(); }
          txSearchClear.hidden = true;
          window.refreshAdminView();
        });
      }

      let txExportCsvBtn = document.getElementById('adm-tx-export-csv');
      if (txExportCsvBtn) {
        txExportCsvBtn.addEventListener('click', function() {
          if (!latestFilteredAdminTxs.length) {
            showToast('Chưa có dữ liệu', 'Không có giao dịch nào trong bộ lọc hiện tại để xuất CSV.', 'warning');
            return;
          }
          let csvEscape = function(val) {
            let str = String(val == null ? '' : val).replace(/"/g, '""');
            return '"' + str + '"';
          };
          let headers = [
            'Mã giao dịch',
            'Thời gian',
            'Thành viên',
            'Email / Mã thẻ',
            'Vai trò',
            'Loại nghiệp vụ',
            'Phiên liên quan',
            'Mã PIN',
            'Chiều dòng tiền',
            'Số tiền (VNĐ)',
            'Trạng thái',
            'Chi tiết'
          ];
          let lines = [headers.map(csvEscape).join(',')];
          latestFilteredAdminTxs.forEach(function(row) {
            lines.push([
              row.rawId,
              row.timeFormatted,
              row.userName,
              row.userMetaText,
              row.roleLabel,
              row.typeLabel,
              row.lotTitle || 'Ví cá nhân Escrow',
              row.pin ? ('#' + row.pin) : '',
              row.isInflow ? 'Tiền vào sàn (+)' : 'Tiền ra khỏi sàn (-)',
              (row.isInflow ? '+' : '-') + String(row.amountNum),
              row.statusLabel,
              row.detailText
            ].map(csvEscape).join(','));
          });
          let blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
          let dlUrl = URL.createObjectURL(blob);
          let link = document.createElement('a');
          link.href = dlUrl;
          link.download = 'so-cai-giao-dich-auctionengine-' + new Date().toISOString().slice(0, 10) + '.csv';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(function() { URL.revokeObjectURL(dlUrl); }, 1000);
          showToast('Đã xuất sổ cái CSV', 'Đã tải xuống ' + latestFilteredAdminTxs.length + ' bản ghi giao dịch.', 'success');
        });
      }

      let auditState = {
        scope: 'ALL',
        search: '',
        actionGroup: 'ALL',
        actor: 'ALL',
        dateRange: 'ALL',
        dateFrom: '',
        dateTo: '',
        page: 1,
        pageSize: 10,
        status: 'ready',
        searchTimer: null
      };

      function scrollAdminToTop() {
        if (window.scrollY <= 0) return;
        let reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        requestAnimationFrame(function() {
          window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
      }

      // Tab switcher & filter navigation
      function switchAdminTab(tabId, shouldScrollTop) {
        if (!tabId) return;
        document.querySelectorAll('.admin-menu-item').forEach(function(item) {
          item.classList.toggle('active', item.getAttribute('data-tab') === tabId);
        });
        document.querySelectorAll('.admin-panel').forEach(function(panel) {
          panel.classList.toggle('active', panel.id === tabId);
        });
        mobileAdminNav.sync();
        if (shouldScrollTop !== false) {
          scrollAdminToTop();
        }
      }

      function syncFilterChips(containerId, activeValue) {
        let wrap = document.getElementById(containerId);
        if (!wrap) return;
        wrap.querySelectorAll('.adm-filter-chip, .adm-segmented-btn').forEach(function(btn) {
          let isActive = btn.getAttribute('data-filter') === activeValue;
          btn.classList.toggle('active', isActive);
          if (btn.getAttribute('role') === 'tab') {
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
          }
        });
      }

      function normalizeAuditScope(raw) {
        return raw === 'ADMIN' || raw === 'USER' ? raw : 'ALL';
      }

      function navigateAdmin(tabId, filterValue, categorySlug) {
        if (tabId === 'adm-auctions') {
          adminFilters.auctions = filterValue || 'ALL';
          adminFilters.category = categorySlug || '';
          syncFilterChips('adm-auctions-filters', adminFilters.auctions);
        } else if (tabId === 'adm-users') {
          adminFilters.users = filterValue || 'ALL';
          syncFilterChips('adm-users-filters', adminFilters.users);
        } else if (tabId === 'adm-products') {
          adminFilters.compliance = filterValue || 'UNRESOLVED';
          syncFilterChips('adm-compliance-filters', adminFilters.compliance);
        } else if (tabId === 'adm-transactions') {
          adminFilters.tx = filterValue || 'ALL';
          syncFilterChips('adm-tx-filters', adminFilters.tx);
        } else if (tabId === 'adm-audit-logs') {
          let nextScope = normalizeAuditScope(filterValue);
          adminFilters.audit = nextScope;
          auditState.scope = nextScope;
          auditState.page = 1;
          syncFilterChips('adm-audit-filters', auditState.scope);
        }

        try {
          let url = new URL(window.location.href);
          url.searchParams.set('tab', tabId);
          if (filterValue) url.searchParams.set('filter', filterValue);
          else url.searchParams.delete('filter');
          if (categorySlug) url.searchParams.set('category', categorySlug);
          else url.searchParams.delete('category');
          window.history.replaceState({}, '', url.pathname + url.search);
        } catch (e) {}

        switchAdminTab(tabId, false);
        if (typeof window.refreshAdminView === 'function') {
          window.refreshAdminView();
        }
        scrollAdminToTop();
      }

      document.querySelectorAll('.admin-menu-item').forEach(function(item) {
        item.addEventListener('click', function() {
          switchAdminTab(this.getAttribute('data-tab'));
        });
      });

      document.querySelectorAll('[data-switch-tab]').forEach(function(trigger) {
        trigger.addEventListener('click', function() {
          switchAdminTab(this.getAttribute('data-switch-tab'));
        });
      });

      let contentArea = document.querySelector('.admin-content-area');
      if (contentArea) {
        contentArea.addEventListener('click', function(e) {
          let navTrigger = e.target.closest('[data-adm-nav]');
          if (navTrigger) {
            e.preventDefault();
            navigateAdmin(
              navTrigger.getAttribute('data-adm-nav'),
              navTrigger.getAttribute('data-adm-filter') || '',
              navTrigger.getAttribute('data-adm-category') || ''
            );
            return;
          }

          let copyTxBtn = e.target.closest('[data-copy-tx-id]');
          if (copyTxBtn) {
            e.preventDefault();
            let txFullId = copyTxBtn.getAttribute('data-copy-tx-id') || '';
            if (txFullId) {
              copyTextWithFeedback(txFullId, 'Đã sao chép mã giao dịch', txFullId);
            }
            return;
          }

          let chip = e.target.closest('.adm-filter-chip, .adm-segmented-btn');
          if (chip) {
            let bar = chip.closest('.adm-filter-bar, .adm-segmented-control');
            let val = chip.getAttribute('data-filter') || 'ALL';
            if (!bar) return;
            if (bar.id === 'adm-auctions-filters') {
              adminFilters.auctions = val;
              if (val === 'ALL') adminFilters.category = '';
            } else if (bar.id === 'adm-users-filters') {
              adminFilters.users = val;
            } else if (bar.id === 'adm-compliance-filters') {
              adminFilters.compliance = val;
            } else if (bar.id === 'adm-tx-filters') {
              adminFilters.tx = val;
            } else if (bar.id === 'adm-audit-filters') {
              let nextAuditScope = normalizeAuditScope(val);
              adminFilters.audit = nextAuditScope;
              auditState.scope = nextAuditScope;
              auditState.page = 1;
            }
            syncFilterChips(bar.id, bar.id === 'adm-audit-filters' ? auditState.scope : val);
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
          }

          let moreMenuBtn = e.target.closest('.adm-auc-more-btn[data-auc-menu-room]');
          if (moreMenuBtn) {
            e.preventDefault();
            e.stopPropagation();
            openRowActionMenu(moreMenuBtn, moreMenuBtn.getAttribute('data-auc-menu-room'));
            return;
          }

          let userLockTrigger = e.target.closest('[data-user-lock-uid]');
          if (userLockTrigger) {
            e.preventDefault();
            openAdminUserLockModal(userLockTrigger.getAttribute('data-user-lock-uid'));
            return;
          }

          let removeChipBtn = e.target.closest('[data-audit-remove-chip]');
          if (removeChipBtn) {
            let chipKey = removeChipBtn.getAttribute('data-audit-remove-chip');
            clearAuditFilterByKey(chipKey);
            return;
          }

          if (e.target.closest('[data-audit-reset-all]')) {
            resetAllAuditFilters();
            return;
          }

          if (e.target.closest('[data-audit-retry]')) {
            retryAuditLogsLoad();
            return;
          }
        });
      }

      function syncAuditToolbarInputs() {
        let searchEl = document.getElementById('adm-audit-search');
        let clearEl = document.getElementById('adm-audit-search-clear');
        let typeEl = document.getElementById('adm-audit-type');
        let actorEl = document.getElementById('adm-audit-actor');
        let rangeEl = document.getElementById('adm-audit-range');
        let customWrap = document.getElementById('adm-audit-custom-dates');
        let fromEl = document.getElementById('adm-audit-date-from');
        let toEl = document.getElementById('adm-audit-date-to');
        let sizeEl = document.getElementById('adm-audit-page-size');

        if (searchEl && searchEl.value !== auditState.search) searchEl.value = auditState.search;
        if (clearEl) clearEl.hidden = !auditState.search;
        if (typeEl) typeEl.value = auditState.actionGroup;
        if (actorEl) actorEl.value = auditState.actor;
        if (rangeEl) rangeEl.value = auditState.dateRange;
        if (customWrap) customWrap.hidden = auditState.dateRange !== 'CUSTOM';
        if (fromEl && fromEl.value !== auditState.dateFrom) fromEl.value = auditState.dateFrom;
        if (toEl && toEl.value !== auditState.dateTo) toEl.value = auditState.dateTo;
        if (sizeEl) sizeEl.value = String(auditState.pageSize);
        syncFilterChips('adm-audit-filters', auditState.scope);
      }

      function resetAllAuditFilters() {
        auditState.scope = 'ALL';
        adminFilters.audit = 'ALL';
        auditState.search = '';
        auditState.actionGroup = 'ALL';
        auditState.actor = 'ALL';
        auditState.dateRange = 'ALL';
        auditState.dateFrom = '';
        auditState.dateTo = '';
        auditState.page = 1;
        syncAuditToolbarInputs();
        if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
      }

      function clearAuditFilterByKey(key) {
        if (key === 'scope') {
          auditState.scope = 'ALL';
          adminFilters.audit = 'ALL';
        } else if (key === 'search') {
          auditState.search = '';
        } else if (key === 'actionGroup') {
          auditState.actionGroup = 'ALL';
        } else if (key === 'actor') {
          auditState.actor = 'ALL';
        } else if (key === 'dateRange') {
          auditState.dateRange = 'ALL';
          auditState.dateFrom = '';
          auditState.dateTo = '';
        }
        auditState.page = 1;
        syncAuditToolbarInputs();
        if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
      }

      function retryAuditLogsLoad() {
        auditState.status = 'loading';
        if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
        setTimeout(function() {
          try {
            if (typeof store.getAuditLogs === 'function') store.getAuditLogs();
            auditState.status = 'ready';
          } catch (err) {
            auditState.status = 'error';
          }
          if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
        }, 180);
      }

      function bindAuditToolbarControls() {
        let toolbar = document.getElementById('adm-audit-toolbar');
        if (!toolbar || toolbar.dataset.auditBound === 'true') return;
        toolbar.dataset.auditBound = 'true';

        let searchEl = document.getElementById('adm-audit-search');
        let clearEl = document.getElementById('adm-audit-search-clear');
        let typeEl = document.getElementById('adm-audit-type');
        let actorEl = document.getElementById('adm-audit-actor');
        let rangeEl = document.getElementById('adm-audit-range');
        let fromEl = document.getElementById('adm-audit-date-from');
        let toEl = document.getElementById('adm-audit-date-to');
        let resetEl = document.getElementById('adm-audit-reset');
        let sizeEl = document.getElementById('adm-audit-page-size');
        let prevEl = document.getElementById('adm-audit-prev');
        let nextEl = document.getElementById('adm-audit-next');

        function applySearchImmediate() {
          if (auditState.searchTimer) {
            clearTimeout(auditState.searchTimer);
            auditState.searchTimer = null;
          }
          auditState.search = searchEl ? searchEl.value : '';
          auditState.page = 1;
          if (clearEl) clearEl.hidden = !auditState.search;
          if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
        }

        if (searchEl) {
          searchEl.addEventListener('input', function() {
            if (clearEl) clearEl.hidden = !searchEl.value;
            if (auditState.searchTimer) clearTimeout(auditState.searchTimer);
            auditState.searchTimer = setTimeout(applySearchImmediate, 150);
          });
          searchEl.addEventListener('keydown', function(ev) {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              applySearchImmediate();
            }
          });
        }

        if (clearEl) {
          clearEl.addEventListener('click', function() {
            if (searchEl) {
              searchEl.value = '';
              searchEl.focus();
            }
            applySearchImmediate();
          });
        }

        if (typeEl) {
          typeEl.addEventListener('change', function() {
            auditState.actionGroup = typeEl.value || 'ALL';
            auditState.page = 1;
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
          });
        }

        if (actorEl) {
          actorEl.addEventListener('change', function() {
            auditState.actor = actorEl.value || 'ALL';
            auditState.page = 1;
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
          });
        }

        if (rangeEl) {
          rangeEl.addEventListener('change', function() {
            auditState.dateRange = rangeEl.value || 'ALL';
            if (auditState.dateRange !== 'CUSTOM') {
              auditState.dateFrom = '';
              auditState.dateTo = '';
            }
            auditState.page = 1;
            syncAuditToolbarInputs();
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
          });
        }

        [fromEl, toEl].forEach(function(dateInput) {
          if (!dateInput) return;
          dateInput.addEventListener('change', function() {
            auditState.dateFrom = fromEl ? fromEl.value : '';
            auditState.dateTo = toEl ? toEl.value : '';
            auditState.page = 1;
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
          });
        });

        if (resetEl) {
          resetEl.addEventListener('click', resetAllAuditFilters);
        }

        if (sizeEl) {
          sizeEl.addEventListener('change', function() {
            auditState.pageSize = Number(sizeEl.value) || 10;
            auditState.page = 1;
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
          });
        }

        function scrollAuditTableToHeaderIfNeeded() {
          let tableWrap = document.getElementById('adm-audit-table-wrap');
          let mobileList = document.getElementById('adm-audit-mobile-list');
          let target = (tableWrap && !tableWrap.hidden && tableWrap.offsetParent !== null)
            ? tableWrap
            : (mobileList && mobileList.offsetParent !== null ? mobileList : null);
          if (!target) return;

          let rect = target.getBoundingClientRect();
          if (rect.top < 0) {
            let prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({
              behavior: prefersReduced ? 'auto' : 'smooth',
              block: 'start'
            });
          }
        }

        if (prevEl) {
          prevEl.addEventListener('click', function() {
            if (auditState.page > 1) {
              auditState.page -= 1;
              if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
              scrollAuditTableToHeaderIfNeeded();
            }
          });
        }

        if (nextEl) {
          nextEl.addEventListener('click', function() {
            if (nextEl.disabled) return;
            auditState.page += 1;
            if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
            scrollAuditTableToHeaderIfNeeded();
          });
        }
      }

      bindAuditToolbarControls();

      window.addEventListener('auction-connection', function(ev) {
        let connected = Boolean(ev && ev.detail);
        let hasCachedLogs = Array.isArray(store.getAuditLogs ? store.getAuditLogs() : []) && (store.getAuditLogs ? store.getAuditLogs().length > 0 : false);
        if (!connected && !hasCachedLogs) {
          auditState.status = 'error';
          if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
        } else if (connected && auditState.status === 'error') {
          auditState.status = 'ready';
          if (typeof window.refreshAdminView === 'function') window.refreshAdminView();
        }
      });

      function renderAlertIconSvg(type) {
        if (type === 'unresolved_violations') {
          return '<svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
        }
        if (type === 'stuck_transactions') {
          return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
        }
        if (type === 'upcoming_30m' || type === 'pending_approval') {
          return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>';
        }
        return '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="3" y1="10" x2="21" y2="10"></line></svg>';
      }

      function renderActivityIconSvg(kind) {
        if (kind === 'danger') {
          return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
        }
        if (kind === 'approve' || kind === 'settle') {
          return '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        }
        if (kind === 'finance') {
          return '<svg viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
        }
        return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>';
      }

      function renderAlertsList(alerts) {
        let strip = document.getElementById('adm-alerts-strip');
        let summaryEl = document.getElementById('adm-alerts-summary');
        if (!strip) return;

        if (!alerts || alerts.length === 0) {
          if (summaryEl) summaryEl.textContent = 'Toàn bộ hệ thống đang vận hành ổn định';
          strip.innerHTML = `
            <div class="adm-alerts-empty">
              <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
              <span>Không có việc cần xử lý</span>
            </div>
          `;
          return;
        }

        let urgentCount = alerts.filter(function(a) { return a.severity === 'high'; }).length;
        if (summaryEl) {
          summaryEl.textContent = urgentCount > 0
            ? urgentCount + ' nhóm cảnh báo ưu tiên cần kiểm tra'
            : alerts.length + ' nhóm đầu việc cần theo dõi';
        }

        strip.innerHTML = '<div class="adm-alerts-list">' + alerts.map(function(alert) {
          let sevCls = alert.severity === 'high'
            ? 'adm-alert-row--high'
            : (alert.severity === 'low' ? 'adm-alert-row--low' : '');
          let badgeCls = alert.severity === 'high'
            ? 'adm-alert-severity--high'
            : (alert.severity === 'low' ? 'adm-alert-severity--low' : '');
          return `
            <button type="button" class="adm-alert-row ${sevCls}" data-adm-nav="${escapeHtml(alert.tab)}" data-adm-filter="${escapeHtml(alert.filter)}">
              <span class="adm-alert-row__left">
                <span class="adm-alert-icon" aria-hidden="true">${renderAlertIconSvg(alert.type)}</span>
                <span class="adm-alert-text">${escapeHtml(alert.label)}</span>
              </span>
              <span class="adm-alert-row__right">
                <span class="adm-alert-severity ${badgeCls}">${escapeHtml(alert.severityLabel || 'Cần xử lý')}</span>
                <span class="adm-alert-link-text">${escapeHtml(alert.actionLabel || 'Xem chi tiết')} →</span>
              </span>
            </button>
          `;
        }).join('') + '</div>';
      }

      let _alertsSeq = 0;
      function syncDashboardAlerts(rooms, txs, deposits) {
        let localAlerts = computeDashboardAlerts({ rooms: rooms, txs: txs, deposits: deposits, getLotStatus: getLotStatus });
        renderAlertsList(localAlerts);

        if (store.sharedMemory && typeof fetch === 'function') {
          let reqSeq = ++_alertsSeq;
          fetch('/admin/dashboard/alerts', { cache: 'no-store' })
            .then(function(res) { return res.ok ? res.json() : null; })
            .then(function(payload) {
              if (reqSeq === _alertsSeq && payload && Array.isArray(payload.alerts)) {
                renderAlertsList(payload.alerts);
              }
            })
            .catch(function() {});
        }
      }

      function renderOverviewPanel(store, rooms, users, cats, deposits, logs, txs) {
        syncDashboardAlerts(rooms, txs, deposits);

        let stats = computeAdminAnalytics({ rooms: rooms, users: users, cats: cats, deposits: deposits, getLotStatus: getLotStatus });

        // Tầng 2: Dải chỉ số chính (3–4 số quan trọng, không viền/icon template)
        let gmvEl = document.getElementById('kpi-gmv');
        let gmvDeltaEl = document.getElementById('kpi-gmv-delta');
        if (gmvEl) {
          gmvEl.textContent = formatCompactVND(stats.totalGmv);
          gmvEl.title = store.formatCurrency(stats.totalGmv);
        }
        if (gmvDeltaEl) {
          gmvDeltaEl.hidden = false;
          if (stats.gmvDeltaPct !== null) {
            let isUp = stats.gmvDeltaPct >= 0;
            gmvDeltaEl.className = 'adm-metric-sub ' + (isUp ? 'adm-metric-sub--up' : 'adm-metric-sub--down');
            gmvDeltaEl.textContent = (isUp ? 'Tăng ' + stats.gmvDeltaPct : 'Giảm ' + Math.abs(stats.gmvDeltaPct)) + '% so với tuần trước';
          } else {
            gmvDeltaEl.className = 'adm-metric-sub';
            gmvDeltaEl.textContent = stats.soldCount > 0
              ? 'Từ ' + stats.soldCount + ' phiên chốt thành công'
              : 'Chưa có phiên chốt thành công';
          }
        }

        let liveEl = document.getElementById('kpi-live');
        let liveSubEl = document.getElementById('kpi-live-sub');
        if (liveEl) liveEl.textContent = stats.liveCount + ' phiên';
        if (liveSubEl) {
          liveSubEl.hidden = false;
          if (stats.createdDeltaPct !== null) {
            let createdUp = stats.createdDeltaPct >= 0;
            liveSubEl.className = 'adm-metric-sub ' + (createdUp ? 'adm-metric-sub--up' : 'adm-metric-sub--down');
            liveSubEl.textContent = 'Phiên mới ' + (createdUp ? 'tăng ' : 'giảm ') + Math.abs(stats.createdDeltaPct) + '% so với tuần trước';
          } else {
            liveSubEl.className = 'adm-metric-sub';
            liveSubEl.textContent = stats.totalRooms > 0
              ? 'Trên tổng ' + stats.totalRooms + ' phiên hiện có'
              : 'Chưa có phiên nào trên sàn';
          }
        }

        let pendingEl = document.getElementById('kpi-pending');
        let pendingSubEl = document.getElementById('kpi-pending-sub');
        if (pendingEl) pendingEl.textContent = stats.pendingCount + ' phiên';
        if (pendingSubEl) {
          pendingSubEl.hidden = false;
          pendingSubEl.textContent = stats.waitingCount > 0
            ? stats.waitingCount + ' phiên chờ mở'
            : 'Không có phiên chờ mở';
        }

        let usersEl = document.getElementById('kpi-users');
        let escrowSubEl = document.getElementById('kpi-escrow-inline');
        if (usersEl) usersEl.textContent = stats.totalUsers + ' tài khoản';
        if (escrowSubEl) {
          escrowSubEl.hidden = false;
          if (stats.totalEscrow > 0) {
            escrowSubEl.textContent = 'Tiền ký quỹ: ' + formatCompactVND(stats.totalEscrow);
          } else if (stats.lockedUsersCount > 0) {
            escrowSubEl.textContent = stats.activeUsersCount + ' hoạt động • ' + stats.lockedUsersCount + ' bị khóa';
          } else {
            escrowSubEl.textContent = stats.activeUsersCount + ' tài khoản hoạt động';
          }
        }

        // Tầng 3: Biểu đồ xu hướng (ẩn hoàn toàn khi chưa có doanh thu)
        let trendsBody = document.getElementById('adm-trends-body');
        if (trendsBody) {
          trendsBody.innerHTML = buildTrendChartsMarkup(stats);
        }

        // Tầng 4: Hoạt động gần nhất (dạng câu tiếng Việt, bỏ sự kiện kỹ thuật)
        let activityWrap = document.getElementById('adm-recent-activity');
        if (activityWrap) {
          let cleanActivities = formatHumanActivityLogs(logs, { rooms: rooms, users: users, includeTechnical: false }).slice(0, 6);
          if (!cleanActivities.length) {
            activityWrap.innerHTML = `
              <div class="adm-charts-empty">
                Chưa có hoạt động nổi bật nào gần đây.
              </div>
            `;
          } else {
            activityWrap.innerHTML = '<div class="adm-activity-list">' + cleanActivities.map(function(item) {
              let iconMod = item.danger
                ? 'adm-act-icon--danger'
                : (item.kind === 'approve' || item.kind === 'settle' ? 'adm-act-icon--settle' : '');
              let textMod = item.danger ? 'adm-activity-sentence--danger' : '';
              return `
                <div class="adm-activity-item">
                  <div class="adm-activity-item__left">
                    <span class="adm-act-icon ${iconMod}" aria-hidden="true">${renderActivityIconSvg(item.kind)}</span>
                    <span class="adm-activity-sentence ${textMod}">${escapeHtml(item.sentence)}</span>
                  </div>
                  <span class="adm-activity-time font-mono" title="${escapeHtml(item.fullTime)}">${escapeHtml(item.relativeTime)}</span>
                </div>
              `;
            }).join('') + '</div>';
          }
        }
      }

      window.refreshAdminView = function() {
        let rooms = store.getRooms() || [];
        let users = store.getUsers() || [];
        let cats = store.getCategories ? store.getCategories() : [];
        let deposits = store.getDeposits ? store.getDeposits() : [];
        let logs = store.getAuditLogs ? store.getAuditLogs() : [];
        let txs = JSON.parse(store.sharedMemory?.get('adminTransactions') || '[]');
        if (!txs.length && users.length && typeof store.getTransactions === 'function') {
          txs = users.flatMap(function(u) {
            return (store.getTransactions(u.uid) || []).map(function(entry) {
              return entry && !entry.uid ? Object.assign({}, entry, { uid: u.uid }) : entry;
            });
          }).sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
        }

        renderOverviewPanel(store, rooms, users, cats, deposits, logs, txs);

        // Chỉ giữ badge cho việc cần xử lý
        let pending = rooms.filter(function(r) { return r.status === 'PENDING_APPROVAL'; }).length;
        let unresolvedViolations = rooms.filter(function(r) {
          return (r.status === 'REJECTED' || r.settleOutcome === 'PAYMENT_DEFAULT') && r.violationStatus !== 'RESOLVED';
        }).length;
        setMenuBadgeCount(document.getElementById('adm-pending-count'), pending);
        setMenuBadgeCount(document.getElementById('adm-violation-count'), unresolvedViolations);

        function renderAdminTableEmpty(colSpan, title, desc) {
          return `
            <tr>
              <td colspan="${colSpan}" style="padding: 28px 18px;">
                <div class="adm-empty-state">
                  <div class="adm-empty-state__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="4" width="18" height="16" rx="2"></rect>
                      <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                  </div>
                  <div class="adm-empty-state__title">${escapeHtml(title)}</div>
                  <p class="adm-empty-state__desc">${escapeHtml(desc)}</p>
                </div>
              </td>
            </tr>
          `;
        }

        // 2. Auctions Management (Search, Status, Category, Date range, Sort, State-Machine Actions)
        let aucCatSel = document.getElementById('adm-auctions-cat');
        if (aucCatSel) {
          let prevCatVal = adminFilters.category || '';
          let catOptions = ['<option value="">Tất cả danh mục</option>'].concat(
            cats.map(function(c) {
              let label = resolveCategoryDisplayName(c.slug, c.name, cats);
              return '<option value="' + escapeHtml(c.slug) + '">' + escapeHtml(label) + '</option>';
            })
          );
          aucCatSel.innerHTML = catOptions.join('');
          aucCatSel.value = prevCatVal;
        }

        let advActiveCount = (adminFilters.category ? 1 : 0)
          + (adminFilters.auctionsDate && adminFilters.auctionsDate !== 'ALL' ? 1 : 0)
          + (adminFilters.auctionsSort && adminFilters.auctionsSort !== 'NEWEST' ? 1 : 0);
        let aucAdvBadgeEl = document.getElementById('adm-auctions-adv-badge');
        if (aucAdvBadgeEl) {
          aucAdvBadgeEl.textContent = String(advActiveCount);
          aucAdvBadgeEl.hidden = advActiveCount === 0;
        }
        let hasAnyAuctionFilter = Boolean(
          (adminFilters.auctions && adminFilters.auctions !== 'ALL') ||
          String(adminFilters.auctionsSearch || '').trim() ||
          advActiveCount > 0
        );
        let aucResetBtnEl = document.getElementById('adm-auctions-reset');
        if (aucResetBtnEl) aucResetBtnEl.hidden = !hasAnyAuctionFilter;

        let aucHintEl = document.querySelector('#adm-auctions .admin-card__hint');
        if (aucHintEl) {
          let activeCatObj = adminFilters.category ? cats.find(function(c) { return c.slug === adminFilters.category; }) : null;
          aucHintEl.textContent = activeCatObj
            ? 'Đang lọc theo danh mục: ' + resolveCategoryDisplayName(activeCatObj.slug, activeCatObj.name, cats) + ' (bấm "Đặt lại" để xem tất cả)'
            : 'Duyệt phiên chờ thẩm định sang phòng chờ, kiểm tra chi tiết hoặc xử lý phiên không có ký quỹ';
        }
        let aucTbody = document.getElementById('adm-auctions-tbody');
        if (aucTbody) {
          let aucQuery = normalizeAdminQuery(adminFilters.auctionsSearch);
          let nowMs = Date.now();
          let startOfTodayMs = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
          let filteredRooms = rooms.filter(function(r) {
            if (adminFilters.category && r.category !== adminFilters.category) return false;
            let eff = getLotStatus(r);
            let f = adminFilters.auctions;
            if (f && f !== 'ALL') {
              if (f === 'PENDING_APPROVAL' || f === 'REJECTED') {
                if (r.status !== f) return false;
              } else if (f === 'WAITING') {
                if (r.status !== 'WAITING' || eff !== 'WAITING') return false;
              } else if (f === 'LIVE') {
                if (eff !== 'LIVE') return false;
              } else if (f === 'ENDED') {
                if (eff !== 'ENDED') return false;
              }
            }
            if (adminFilters.auctionsDate && adminFilters.auctionsDate !== 'ALL') {
              let createdTs = Date.parse(r.createdAt || r.startTime || '');
              if (!Number.isFinite(createdTs)) return false;
              if (adminFilters.auctionsDate === 'TODAY' && createdTs < startOfTodayMs) return false;
              if (adminFilters.auctionsDate === '7D' && createdTs < nowMs - 7 * 86400000) return false;
              if (adminFilters.auctionsDate === '30D' && createdTs < nowMs - 30 * 86400000) return false;
            }
            if (aucQuery) {
              let catDisplay = resolveCategoryDisplayName(r.category, r.categoryName, cats);
              let hay = normalizeAdminQuery([
                r.title,
                r.lotNumber,
                'lot #' + (r.lotNumber || ''),
                r.roomPin,
                '#' + (r.roomPin || ''),
                r.sellerName,
                r.sellerPaddleId,
                catDisplay
              ].join(' '));
              if (hay.indexOf(aucQuery) === -1) return false;
            }
            return true;
          });

          filteredRooms = filteredRooms.slice().sort(function(a, b) {
            if (adminFilters.auctionsSort === 'PRICE_DESC') {
              return (Number(b.startPrice) || 0) - (Number(a.startPrice) || 0);
            }
            if (adminFilters.auctionsSort === 'PRICE_ASC') {
              return (Number(a.startPrice) || 0) - (Number(b.startPrice) || 0);
            }
            let ta = Date.parse(a.createdAt || a.startTime || 0) || 0;
            let tb = Date.parse(b.createdAt || b.startTime || 0) || 0;
            return tb - ta;
          });

          aucTbody.innerHTML = filteredRooms.length ? filteredRooms.map(function(r) {
            let eff = getLotStatus(r);
            let statusKey = r.status === 'PENDING_APPROVAL'
              ? 'PENDING_APPROVAL'
              : (r.status === 'REJECTED' ? 'REJECTED' : eff);

            let statusPillMap = {
              PENDING_APPROVAL: { cls: 'adm-status-pill--pending', label: 'Chờ duyệt' },
              WAITING: { cls: 'adm-status-pill--waiting', label: 'Chờ mở' },
              LIVE: { cls: 'adm-status-pill--live', label: 'Đang mở' },
              ENDED: { cls: 'adm-status-pill--ended', label: 'Kết thúc' },
              REJECTED: { cls: 'adm-status-pill--rejected', label: 'Bị từ chối' }
            };
            let stMeta = statusPillMap[statusKey] || { cls: 'adm-status-pill--ended', label: 'Chờ mở' };
            let statusBadge = '<span class="adm-status-pill ' + stMeta.cls + '">' + stMeta.label + '</span>';
            let canApprove = statusKey === 'PENDING_APPROVAL' || statusKey === 'REJECTED';
            let catLabel = resolveCategoryDisplayName(r.category, r.categoryName, cats);

            return `
              <tr class="adm-auc-row">
                <td class="adm-auc-cell-lot">
                  <div class="adm-auc-title" title="${escapeHtml(r.title)}">${escapeHtml(r.title)}</div>
                  <div class="adm-auc-meta">
                    <span class="adm-auc-id">LOT #${escapeHtml(r.lotNumber || '---')}</span>
                    <span class="adm-auc-sep" aria-hidden="true">&bull;</span>
                    <span class="adm-auc-id">PIN #${escapeHtml(r.roomPin || r.roomId)}</span>
                    <span class="adm-auc-sep" aria-hidden="true">&bull;</span>
                    <span class="adm-auc-cat">${escapeHtml(catLabel)}</span>
                  </div>
                </td>
                <td class="adm-auc-cell-creator">
                  <span class="adm-auc-creator__name">${escapeHtml(r.sellerName || 'Phạm Ngọc Thắng')}</span>
                  <span class="adm-auc-creator__id">${escapeHtml(r.sellerPaddleId || '#PD-6651')}</span>
                </td>
                <td class="adm-auc-price">${escapeHtml(store.formatCurrency(r.startPrice))}</td>
                <td class="adm-cell-nowrap adm-auc-cell-status">${statusBadge}</td>
                <td class="adm-cell-nowrap adm-auc-cell-actions">
                  <div class="adm-auc-actions">
                    <a href="live-room.html?room=${encodeURIComponent(r.roomPin || r.roomId)}" class="adm-auc-btn adm-auc-btn--secondary">Xem chi tiết</a>
                    ${canApprove ? `
                      <button type="button" class="adm-auc-btn adm-auc-btn--approve" onclick="window.approveRoom('${escapeHtml(r.roomId)}')">Duyệt</button>
                    ` : ''}
                    <button
                      type="button"
                      class="adm-auc-more-btn"
                      data-auc-menu-room="${escapeHtml(r.roomId)}"
                      aria-haspopup="menu"
                      aria-expanded="false"
                      aria-label="Thao tác khác cho phiên ${escapeHtml(r.title)}"
                      title="Thao tác khác"
                    >
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                        <circle cx="5" cy="12" r="1.8"></circle>
                        <circle cx="12" cy="12" r="1.8"></circle>
                        <circle cx="19" cy="12" r="1.8"></circle>
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            `;
          }).join('') : renderAdminTableEmpty(5, 'Không có phiên nào khớp bộ lọc', 'Thử thay đổi từ khóa tìm kiếm hoặc bấm "Đặt lại" để xem toàn bộ phiên đấu giá.');
        }

        // 3. Users Management (Search, Admin Role Pill, Monospace Muted Paddle ID, Clean Status, Text Actions & Self-Lock Guard)
        let userTbody = document.getElementById('adm-users-tbody');
        if (userTbody) {
          let activeAdminUser = store.getCurrentUser ? store.getCurrentUser() : null;
          let userQuery = normalizeAdminQuery(adminFilters.usersSearch);
          let filteredUsers = users.filter(function(u) {
            if (adminFilters.users === 'ACTIVE' && u.isLocked === true) return false;
            if (adminFilters.users === 'LOCKED' && u.isLocked !== true) return false;
            if (userQuery) {
              let hay = normalizeAdminQuery([u.fullName, u.email, u.paddleId].join(' '));
              if (hay.indexOf(userQuery) === -1) return false;
            }
            return true;
          });
          userTbody.innerHTML = filteredUsers.length ? filteredUsers.map(function(u) {
            let isLocked = u.isLocked === true;
            let isTargetAdmin = u.isAdmin === true || u.role === 'admin';
            let isSelfOrAdmin = isTargetAdmin || (activeAdminUser && activeAdminUser.uid === u.uid);
            return `
              <tr class="adm-user-row">
                <td class="adm-user-cell-member">
                  <div class="adm-user-name-row">
                    <strong class="adm-user-name">${escapeHtml(u.fullName)}</strong>
                    ${isTargetAdmin ? '<span class="adm-user-role-pill">Admin</span>' : ''}
                  </div>
                  <span class="adm-table-subline">${escapeHtml(u.email)}</span>
                </td>
                <td class="adm-cell-nowrap adm-user-paddle">${escapeHtml(u.paddleId)}</td>
                <td class="adm-cell-balance">${escapeHtml(store.formatCurrency(u.walletAvailable || 0))}</td>
                <td class="adm-cell-nowrap adm-user-cell-status">
                  <span class="adm-user-status ${isLocked ? 'adm-user-status--locked' : 'adm-user-status--active'}">
                    <span class="adm-user-status__dot" aria-hidden="true"></span>
                    <span>${isLocked ? 'Đã khóa' : 'Hoạt động'}</span>
                  </span>
                </td>
                <td class="adm-cell-nowrap adm-user-cell-action">
                  ${isSelfOrAdmin ? `
                    <span class="adm-user-admin-label">Quản trị viên</span>
                  ` : `
                    <button
                      type="button"
                      class="adm-text-action ${isLocked ? 'adm-text-action--unlock' : 'adm-text-action--lock'}"
                      data-user-lock-uid="${escapeHtml(u.uid)}"
                    >
                      ${isLocked ? 'Mở khóa' : 'Khóa'}
                    </button>
                  `}
                </td>
              </tr>
            `;
          }).join('') : renderAdminTableEmpty(5, 'Không có tài khoản nào khớp bộ lọc', 'Thử xóa từ khóa tìm kiếm hoặc chọn "Tất cả" để xem toàn bộ thành viên.');
        }

        // 4. Categories Management
        let catsTbody = document.getElementById('adm-cats-tbody');
        if (catsTbody) {
          catsTbody.innerHTML = cats.length ? cats.map(function(c) {
            return `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px; font-weight: 700; color: var(--text-primary);">${escapeHtml(c.name)}</td>
                <td class="adm-cell-nowrap" style="padding: 12px 18px; font-family: var(--font-mono); color: var(--text-muted);">${escapeHtml(c.slug)}</td>
                <td style="padding: 12px 18px; color: var(--text-secondary);">${escapeHtml(c.desc)}</td>
                <td class="adm-cell-nowrap" style="padding: 12px 18px; text-align: right;">
                  <button type="button" class="btn btn-outline adm-btn-sm adm-btn-danger-outline" onclick="window.deleteCategory('${escapeHtml(c.slug)}')">Xóa</button>
                </td>
              </tr>
            `;
          }).join('') : renderAdminTableEmpty(4, 'Chưa có danh mục tài sản nào', 'Sử dụng biểu mẫu phía trên để tạo danh mục đầu tiên cho sàn đấu giá.');
        }

        // 5. Compliance List
        let compList = document.getElementById('adm-compliance-list');
        if (compList) {
          let flaggedRooms = rooms.filter(function(room) {
            let isViolation = room.status === 'REJECTED' || room.settleOutcome === 'PAYMENT_DEFAULT';
            if (!isViolation) return false;
            if (adminFilters.compliance === 'UNRESOLVED') return room.violationStatus !== 'RESOLVED';
            return true;
          });
          if (!flaggedRooms.length) {
            compList.innerHTML = `
              <div class="adm-empty-state">
                <div class="adm-empty-state__icon adm-empty-state__icon--emerald" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                    <polyline points="9 12 11 14 15 10"></polyline>
                  </svg>
                </div>
                <div class="adm-empty-state__title">Hệ thống sạch — Không có phiên vi phạm</div>
                <p class="adm-empty-state__desc">Toàn bộ phiên đấu giá hiện tại đều đáp ứng tiêu chuẩn thẩm định và chưa ghi nhận hồ sơ vi phạm cần xử lý.</p>
              </div>
            `;
          } else {
            compList.innerHTML = flaggedRooms.map(function(room) {
              let issueText = room.status === 'REJECTED'
                ? 'Lý do từ chối: ' + (room.rejectionReason || 'Không đạt tiêu chuẩn thẩm định')
                : 'Vi phạm tất toán (không đủ số dư sau khi thắng thầu)';
              return `
                <div class="adm-compliance-item">
                  <div>
                    <div class="adm-compliance-item__title">${escapeHtml(room.title)} <span class="adm-table-subline font-mono">(#${escapeHtml(room.roomPin || room.roomId)})</span></div>
                    <div class="adm-compliance-item__reason">${escapeHtml(issueText)}</div>
                  </div>
                  <div class="adm-row-actions">
                    ${room.status === 'REJECTED' ? `<button type="button" class="btn btn-outline adm-btn-sm" onclick="window.approveRoom('${escapeHtml(room.roomId)}')">Xem xét duyệt lại</button>` : ''}
                    <button type="button" class="btn btn-outline adm-btn-sm adm-btn-danger-outline" onclick="window.adminDeleteRoom('${escapeHtml(room.roomId)}')">Xóa phiên</button>
                  </div>
                </div>
              `;
            }).join('');
          }
        }

        // 6. Global Fintech Transactions Ledger (6 Columns + Summary Strip + CSV)
        let txTbody = document.getElementById('adm-tx-tbody');
        if (txTbody) {
          let userById = {};
          users.forEach(function(u) { if (u && u.uid) userById[u.uid] = u; });

          let roomByKey = {};
          let endedOrRejectedRoomSet = {};
          rooms.forEach(function(r) {
            if (!r) return;
            if (r.roomId) roomByKey[String(r.roomId)] = r;
            if (r.roomPin) roomByKey[String(r.roomPin)] = r;
            if (r.lotNumber) roomByKey['lot-' + String(r.lotNumber)] = r;
            let rEff = typeof getLotStatus === 'function' ? getLotStatus(r) : r.status;
            if (r.status === 'REJECTED' || rEff === 'ENDED') {
              if (r.roomId) endedOrRejectedRoomSet[r.roomId] = true;
              if (r.roomPin) endedOrRejectedRoomSet[r.roomPin] = true;
            }
          });

          let formatAdminTxShortId = function(rawId) {
            let s = String(rawId || '').trim();
            let m = s.match(/^([a-z]+)-\d*(\d{4})-(\d+)$/i);
            if (m) {
              return m[1].toLowerCase() + '-...' + m[2] + '-' + m[3];
            }
            if (s.length > 15) {
              return s.slice(0, 3) + '-...' + s.slice(-8);
            }
            return s || 'tx-0000';
          };

          let formatAdminTxTimestamp = function(ts) {
            let d = new Date(Number(ts) || Date.now());
            if (Number.isNaN(d.getTime())) return '—';
            let hh = String(d.getHours()).padStart(2, '0');
            let mm = String(d.getMinutes()).padStart(2, '0');
            let ss = String(d.getSeconds()).padStart(2, '0');
            let dd = String(d.getDate()).padStart(2, '0');
            let mo = String(d.getMonth() + 1).padStart(2, '0');
            return hh + ':' + mm + ':' + ss + ' \u2022 ' + dd + '/' + mo + '/' + d.getFullYear();
          };

          let combinedRawTxs = txs.map(function(t) { return Object.assign({}, t); });
          let matchedActiveLockedTxs = new Set();

          // Reconcile & backfill legacy deposits that predate ESCROW_LOCK transactions
          deposits.forEach(function(dep) {
            if (!dep) return;
            let existingLock = combinedRawTxs.find(function(tx) {
              if (String(tx.type || '').toUpperCase() !== 'ESCROW_LOCK') return false;
              if (tx.depositId && tx.depositId === dep.id) return true;
              return tx.uid === dep.uid &&
                (tx.roomId === dep.roomId || (dep.roomPin && tx.roomPin === dep.roomPin)) &&
                Number(tx.amount) === Number(dep.amount);
            });
            let isStuckEscrow = dep.status === 'LOCKED' &&
              Boolean(endedOrRejectedRoomSet[dep.roomId] || (dep.roomPin && endedOrRejectedRoomSet[dep.roomPin]));

            if (existingLock) {
              if (dep.status === 'LOCKED') matchedActiveLockedTxs.add(existingLock);
              if (isStuckEscrow) existingLock._stuckEscrow = true;
              else if (dep.status === 'APPLIED_TO_WIN') existingLock.status = 'APPLIED_TO_WIN';
              else if (dep.status === 'REFUNDED') existingLock.status = 'COMPLETED';
              else if (dep.status === 'FORFEITED') existingLock.status = 'DEDUCTED';
              if (!existingLock.roomId) existingLock.roomId = dep.roomId;
              if (!existingLock.roomPin) existingLock.roomPin = dep.roomPin;
            } else {
              let backfilledTx = {
                id: dep.id || ('dep-' + (dep.timestamp || Date.now())),
                uid: dep.uid || '',
                _fallbackName: dep.fullName || '',
                _fallbackPaddle: dep.paddleId || '',
                type: 'ESCROW_LOCK',
                amount: Number(dep.amount) || 0,
                roomId: dep.roomId || '',
                roomPin: dep.roomPin || '',
                depositId: dep.id || '',
                timestamp: Number(dep.timestamp) || Date.now(),
                status: isStuckEscrow ? 'STUCK' : (dep.status === 'APPLIED_TO_WIN' ? 'APPLIED_TO_WIN' : (dep.status === 'REFUNDED' ? 'COMPLETED' : 'LOCKED')),
                _stuckEscrow: isStuckEscrow,
                method: 'Ký quỹ Escrow 15%'
              };
              if (dep.status === 'LOCKED') matchedActiveLockedTxs.add(backfilledTx);
              combinedRawTxs.push(backfilledTx);
            }
          });

          // Reconcile orphaned ESCROW_LOCK entries whose LOCKED deposit no longer exists
          // (e.g. after legacy reset or settlement cleanup) so table status matches summary Escrow
          combinedRawTxs.forEach(function(tx) {
            if (!tx || String(tx.type || '').toUpperCase() !== 'ESCROW_LOCK') return;
            if (String(tx.status || '').toUpperCase() === 'LOCKED' && !matchedActiveLockedTxs.has(tx)) {
              tx.status = 'COMPLETED';
            }
          });

          // Summary metrics (Row 3): currently locked Escrow, total disbursed/settled payouts & filtered volume
          let ledgerSummary = computeTransactionLedgerSummary({ txs: combinedRawTxs, deposits: deposits });
          let escrowMetricEl = document.getElementById('adm-tx-metric-escrow');
          let payoutMetricEl = document.getElementById('adm-tx-metric-payout');
          if (escrowMetricEl) escrowMetricEl.textContent = store.formatCurrency(ledgerSummary.totalLockedEscrow);
          if (payoutMetricEl) payoutMetricEl.textContent = store.formatCurrency(ledgerSummary.totalDisbursedPayout);

          let txOrderRank = { SETTLEMENT_PAYOUT: 5, SETTLEMENT: 4, SETTLEMENT_DEFAULT: 4, REFUND: 3, ESCROW_REFUND: 3, ESCROW_LOCK: 2, TOPUP: 1, WITHDRAW: 1 };
          combinedRawTxs.sort(function(a, b) {
            let diff = (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0);
            if (diff !== 0) return diff;
            return (txOrderRank[b.type] || 0) - (txOrderRank[a.type] || 0);
          });

          let normalizedRows = combinedRawTxs.map(function(t) {
            let rawType = String(t.type || 'TRANSFER').toUpperCase();
            let rawStatus = String(t.status || 'SUCCESS').toUpperCase();
            let rawText = String(t.desc || t.title || '');
            let pinMatch = rawText.match(/#(?:LOT-)?(\d{3,8})/i) || rawText.match(/Lot\s*#(\d{2,6})/i);
            let parsedCode = pinMatch ? pinMatch[1] : '';

            let room = (t.roomId && roomByKey[String(t.roomId)]) ||
              (t.roomPin && roomByKey[String(t.roomPin)]) ||
              (parsedCode && (roomByKey[parsedCode] || roomByKey['room-' + parsedCode] || roomByKey['lot-' + parsedCode])) ||
              null;

            let pin = t.roomPin || (room && room.roomPin) || parsedCode || '';
            let lotTitle = t.roomTitle || (room && room.title) || '';
            if (!lotTitle && rawText) {
              let parenMatch = rawText.match(/\(([^)]+)\)\s*$/);
              if (parenMatch && !/tịch thu|kết thúc/i.test(parenMatch[1])) {
                lotTitle = parenMatch[1].trim();
              } else if (/Lot\s*#\d+\s+(.+)$/i.test(rawText)) {
                lotTitle = rawText.replace(/^.*Lot\s*#\d+\s+/i, '').trim();
              }
            }

            // Resolve User & Buyer/Seller Role
            let userObj = (t.uid && userById[t.uid]) || null;
            if (!userObj && room) {
              if (rawType === 'SETTLEMENT_PAYOUT' && room.sellerId) userObj = userById[room.sellerId] || null;
              else if (rawType === 'SETTLEMENT' && room.winnerUid) userObj = userById[room.winnerUid] || null;
            }
            if (!userObj && users.length) {
              userObj = userById['usr-thang-6651'] || users[0];
            }
            let userName = (userObj && userObj.fullName) || t._fallbackName || 'Thành viên sàn';
            let userEmail = (userObj && userObj.email) || '';
            let userPaddle = (userObj && userObj.paddleId) || t._fallbackPaddle || '';
            let userMetaText = userEmail && userPaddle
              ? (userEmail + ' \u00B7 ' + userPaddle)
              : (userEmail || userPaddle || '—');

            let isSellerRole = rawType === 'SETTLEMENT_PAYOUT' || t.actorRole === 'SELLER';
            let roleLabel = isSellerRole ? 'Người bán' : 'Người mua';

            // Vietnamese Business Type Badge
            let typeLabel = rawType;
            let typeBadgeMod = 'adm-tx-type--neutral';
            if (rawType === 'SETTLEMENT') {
              typeLabel = 'Tất toán phiên';
              typeBadgeMod = 'adm-tx-type--settlement';
            } else if (rawType === 'SETTLEMENT_PAYOUT') {
              typeLabel = 'Giải ngân bán';
              typeBadgeMod = 'adm-tx-type--payout';
            } else if (rawType === 'ESCROW_LOCK') {
              typeLabel = 'Ký quỹ 15%';
              typeBadgeMod = 'adm-tx-type--escrow';
            } else if (rawType === 'REFUND' || rawType === 'ESCROW_REFUND') {
              typeLabel = 'Hoàn cọc';
              typeBadgeMod = 'adm-tx-type--refund';
            } else if (rawType === 'TOPUP') {
              typeLabel = 'Nạp ví';
              typeBadgeMod = 'adm-tx-type--topup';
            } else if (rawType === 'WITHDRAW') {
              typeLabel = 'Rút ví';
              typeBadgeMod = 'adm-tx-type--refund';
            } else if (rawType === 'SETTLEMENT_DEFAULT') {
              typeLabel = 'Tịch thu cọc';
              typeBadgeMod = 'adm-tx-type--error';
            }

            // Cash-flow direction relative to platform
            let isOutflow = rawType === 'REFUND' || rawType === 'ESCROW_REFUND' || rawType === 'SETTLEMENT_PAYOUT' || rawType === 'WITHDRAW';
            let isInflow = !isOutflow;
            let amountNum = Number(t.amount) || 0;

            // Status & Detail
            let isErrorState = ['FAILED', 'ERROR', 'FORFEITED'].indexOf(rawStatus) > -1 || rawType === 'SETTLEMENT_DEFAULT';
            let isPendingState = !isErrorState && (['PENDING', 'SUSPENDED', 'STUCK'].indexOf(rawStatus) > -1 || Boolean(t._stuckEscrow));

            let statusLabel = 'Thành công';
            let statusMod = 'adm-tx-status--ok';
            let detailText = '';

            if (isErrorState) {
              statusLabel = 'Lỗi';
              statusMod = 'adm-tx-status--error';
              detailText = rawType === 'SETTLEMENT_DEFAULT' ? 'Thiếu số dư tất toán 85%' : 'Giao dịch thất bại';
            } else if (isPendingState) {
              statusLabel = 'Đang treo';
              statusMod = 'adm-tx-status--pending';
              detailText = t._stuckEscrow ? 'Cọc chưa mở khóa sau phiên' : 'Đang chờ đối soát';
            } else {
              if (rawType === 'SETTLEMENT') detailText = 'Cấn trừ 15% cọc + 85% ví';
              else if (rawType === 'SETTLEMENT_PAYOUT') detailText = 'Đã cộng ví người bán';
              else if (rawType === 'ESCROW_LOCK') {
                detailText = rawStatus === 'LOCKED'
                  ? 'Đang tạm giữ Escrow'
                  : (rawStatus === 'APPLIED_TO_WIN' || rawStatus === 'DEDUCTED' ? 'Đã cấn trừ tất toán' : 'Đã đối soát cọc');
              } else if (rawType === 'REFUND' || rawType === 'ESCROW_REFUND') {
                detailText = /hủy phiên/i.test(rawText) || t.refundReason === 'CANCELLED'
                  ? 'Hoàn 100% do hủy phiên'
                  : 'Hoàn 100% cọc về ví';
              } else if (rawType === 'TOPUP') {
                detailText = t.method || 'Ghi có ví khả dụng';
              } else {
                detailText = t.method || 'Hoàn tất';
              }
            }

            let rawId = String(t.id || 'tx-0000');
            let shortId = formatAdminTxShortId(rawId);
            let timeFormatted = formatAdminTxTimestamp(t.timestamp);

            return {
              rawId: rawId,
              shortId: shortId,
              timeFormatted: timeFormatted,
              rawType: rawType,
              typeLabel: typeLabel,
              typeBadgeMod: typeBadgeMod,
              userName: userName,
              userMetaText: userMetaText,
              roleLabel: roleLabel,
              isSellerRole: isSellerRole,
              lotTitle: lotTitle,
              pin: pin,
              navRoomTarget: room ? (room.roomPin || room.roomId || '') : '',
              isInflow: isInflow,
              amountNum: amountNum,
              isIssue: isErrorState || isPendingState,
              statusLabel: statusLabel,
              statusMod: statusMod,
              detailText: detailText
            };
          });

          let qTx = normalizeAdminQuery(adminFilters.txSearch).replace(/^#/, '');
          let filteredTxs = normalizedRows.filter(function(row) {
            let f = adminFilters.tx || 'ALL';
            if (f === 'SETTLEMENT' && row.rawType !== 'SETTLEMENT') return false;
            if (f === 'PAYOUT' && row.rawType !== 'SETTLEMENT_PAYOUT') return false;
            if (f === 'ESCROW' && ['ESCROW_LOCK', 'REFUND', 'ESCROW_REFUND'].indexOf(row.rawType) === -1) return false;
            if (f === 'ISSUES' && !row.isIssue) return false;

            if (qTx) {
              let hay = normalizeAdminQuery([
                row.rawId,
                row.shortId,
                row.userName,
                row.userMetaText,
                row.roleLabel,
                row.typeLabel,
                row.lotTitle,
                row.pin,
                row.detailText
              ].join(' '));
              if (hay.indexOf(qTx) === -1) return false;
            }
            return true;
          });

          latestFilteredAdminTxs = filteredTxs;

          let volumeMetricEl = document.getElementById('adm-tx-metric-volume');
          if (volumeMetricEl) {
            let filteredVolume = filteredTxs.reduce(function(sum, row) {
              return sum + (Number(row.amountNum) || 0);
            }, 0);
            volumeMetricEl.textContent = store.formatCurrency(filteredVolume);
          }

          let txCountEl = document.getElementById('adm-tx-total-count');
          if (txCountEl) {
            txCountEl.textContent = filteredTxs.length + ' giao dịch';
          }

          txTbody.innerHTML = filteredTxs.length ? filteredTxs.map(function(row) {
            let relatedHtml = '';
            if (row.lotTitle || row.pin) {
              let lotName = row.lotTitle || 'Phiên đấu giá';
              let pinTag = row.pin ? ('<span class="adm-tx-lot-pin font-mono">#' + escapeHtml(row.pin) + '</span>') : '';
              if (row.navRoomTarget) {
                relatedHtml = `
                  <a href="live-room.html?room=${encodeURIComponent(row.navRoomTarget)}" class="adm-tx-lot-link" title="${escapeHtml(lotName + (row.pin ? ' (#' + row.pin + ')' : ''))}">
                    <span class="adm-tx-lot-title">${escapeHtml(lotName)}</span>
                    ${pinTag}
                  </a>
                `;
              } else {
                relatedHtml = `
                  <div class="adm-tx-lot-static" title="Phiên này không còn trên sàn">
                    <span class="adm-tx-lot-title">${escapeHtml(lotName)}</span>
                    ${pinTag}
                    <span class="adm-tx-lot-archived">Không còn trên sàn</span>
                  </div>
                `;
              }
            } else {
              relatedHtml = '<span class="adm-tx-lot-wallet">Ví cá nhân Escrow</span>';
            }

            let signedAmount = (row.isInflow ? '+' : '-') + String(store.formatCurrency(row.amountNum)).replace(/\s+₫$/, '\u00A0₫');

            return `
              <tr class="adm-tx-row">
                <td class="adm-tx-cell adm-tx-cell--id">
                  <div class="adm-tx-id-line">
                    <span class="adm-tx-short-id font-mono" title="${escapeHtml(row.rawId)}">${escapeHtml(row.shortId)}</span>
                    <button type="button" class="adm-tx-copy-btn" data-copy-tx-id="${escapeHtml(row.rawId)}" title="Sao chép mã giao dịch đầy đủ" aria-label="Sao chép mã ${escapeHtml(row.rawId)}">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                    </button>
                  </div>
                  <div class="adm-tx-timestamp">${escapeHtml(row.timeFormatted)}</div>
                </td>
                <td class="adm-tx-cell adm-tx-cell--user">
                  <div class="adm-tx-user-top">
                    <span class="adm-tx-user-name" title="${escapeHtml(row.userName)}">${escapeHtml(row.userName)}</span>
                    <span class="adm-tx-role-badge ${row.isSellerRole ? 'adm-tx-role-badge--seller' : 'adm-tx-role-badge--buyer'}">${escapeHtml(row.roleLabel)}</span>
                  </div>
                  <div class="adm-tx-user-meta" title="${escapeHtml(row.userMetaText)}">${escapeHtml(row.userMetaText)}</div>
                </td>
                <td class="adm-tx-cell adm-tx-cell--type">
                  <span class="adm-tx-type-badge ${row.typeBadgeMod}">${escapeHtml(row.typeLabel)}</span>
                </td>
                <td class="adm-tx-cell adm-tx-cell--lot">
                  ${relatedHtml}
                </td>
                <td class="adm-tx-cell adm-tx-cell--amount">
                  <span class="adm-tx-amount ${row.isInflow ? 'adm-tx-amount--in' : 'adm-tx-amount--out'}">${escapeHtml(signedAmount)}</span>
                </td>
                <td class="adm-tx-cell adm-tx-cell--status">
                  <span class="adm-tx-status-pill ${row.statusMod}">${escapeHtml(row.statusLabel)}</span>
                  <div class="adm-tx-status-detail" title="${escapeHtml(row.detailText)}">${escapeHtml(row.detailText)}</div>
                </td>
              </tr>
            `;
          }).join('') : renderAdminTableEmpty(6, 'Không có giao dịch nào khớp bộ lọc', 'Thử xóa từ khóa tìm kiếm hoặc chuyển tab lọc về "Tất cả" để xem toàn bộ sổ cái.');
        }

        // 7. Audit Log (Phase 1 UX Foundation + Phase 2 Visual Refinement)
        renderAuditLogSection(logs, rooms, users, cats);
        mobileAdminNav.sync();
      };

      function renderAuditObjectMarkup(entry) {
        let primaryHtml = entry.objectName
          ? `${entry.objectType ? `<span class="adm-audit-object__type">${escapeHtml(entry.objectType)}: </span>` : ''}<span class="adm-audit-object__name">${escapeHtml(entry.objectName)}</span>`
          : `<span class="adm-audit-object__fallback">${escapeHtml(entry.objectFallback || 'Không có đối tượng liên quan')}</span>`;
        let tooltipText = entry.objectName
          ? (entry.objectType ? entry.objectType + ': ' + entry.objectName : entry.objectName)
          : (entry.objectFallback || 'Không có đối tượng liên quan');
        let hasSub = Boolean(entry.objectId || entry.objectMeta);
        let subHtml = hasSub
          ? `<div class="adm-audit-object__sub">${entry.objectId ? `<span class="adm-audit-object__id">${escapeHtml(entry.objectId)}</span>` : ''}${entry.objectMeta ? `<span class="adm-audit-object__meta" title="${escapeHtml(entry.objectMeta)}">${escapeHtml(entry.objectMeta)}</span>` : ''}</div>`
          : '';
        return `
          <div class="adm-audit-object">
            <div class="adm-audit-object__primary" title="${escapeHtml(tooltipText)}">${primaryHtml}</div>
            ${subHtml}
          </div>
        `;
      }

      function renderAuditActorMarkup(entry) {
        if (entry.actorRole === 'SYSTEM') {
          return '<span class="adm-audit-actor"><span class="adm-actor-role-badge">Hệ thống</span></span>';
        }
        let badgeHtml = entry.actorRole === 'ADMIN'
          ? '<span class="adm-actor-role-badge adm-actor-role-badge--admin">ADMIN</span>'
          : '<span class="adm-actor-role-badge">USER</span>';
        return `
          <span class="adm-audit-actor" title="${escapeHtml(entry.actorName)}">
            <span class="adm-audit-actor__name">${escapeHtml(entry.actorName)}</span>
            ${badgeHtml}
          </span>
        `;
      }

      function renderAuditSkeletonRows(count) {
        let rows = [];
        for (let i = 0; i < count; i++) {
          rows.push(`
            <tr class="adm-audit-skeleton-row" aria-hidden="true">
              <td><span class="adm-audit-skel adm-audit-skel--sm" style="margin-top:0;width:58px;"></span><span class="adm-audit-skel adm-audit-skel--sm"></span></td>
              <td><span class="adm-audit-skel adm-audit-skel--md"></span></td>
              <td><span class="adm-audit-skel adm-audit-skel--lg"></span><span class="adm-audit-skel adm-audit-skel--sm" style="width:92px;"></span></td>
              <td><span class="adm-audit-skel adm-audit-skel--md" style="width:110px;"></span></td>
            </tr>
          `);
        }
        return rows.join('');
      }

      function renderAuditLogSection(rawLogs, rooms, users, cats) {
        let auditTbody = document.getElementById('adm-audit-tbody');
        let tableWrap = document.getElementById('adm-audit-table-wrap');
        let mobileList = document.getElementById('adm-audit-mobile-list');
        let stateBox = document.getElementById('adm-audit-state');
        let pagBar = document.getElementById('adm-audit-pagination');
        let chipsBox = document.getElementById('adm-audit-active-chips');
        let resetBtn = document.getElementById('adm-audit-reset');
        let actorSelect = document.getElementById('adm-audit-actor');
        if (!auditTbody || !tableWrap || !stateBox || !pagBar) return;

        if (auditState.status === 'loading') {
          stateBox.hidden = true;
          pagBar.hidden = true;
          tableWrap.hidden = false;
          auditTbody.innerHTML = renderAuditSkeletonRows(6);
          if (mobileList) mobileList.innerHTML = '';
          return;
        }

        if (auditState.status === 'error') {
          tableWrap.hidden = true;
          pagBar.hidden = true;
          if (mobileList) mobileList.innerHTML = '';
          stateBox.hidden = false;
          stateBox.innerHTML = `
            <div class="adm-audit-state__icon adm-audit-state__icon--error" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            </div>
            <h3 class="adm-audit-state__title">Không thể tải nhật ký hệ thống</h3>
            <p class="adm-audit-state__desc">Kết nối tới dữ liệu nhật ký tạm thời gián đoạn. Vui lòng thử tải lại.</p>
            <button type="button" class="adm-audit-state__btn" data-audit-retry>Thử lại</button>
          `;
          return;
        }

        let normalizedEntries;
        try {
          normalizedEntries = formatAuditTableEntries(rawLogs, {
            rooms: rooms,
            users: users,
            categories: cats,
            includeTechnical: false
          });
        } catch (err) {
          auditState.status = 'error';
          renderAuditLogSection(rawLogs, rooms, users, cats);
          return;
        }

        let result = queryAuditLogEntries(normalizedEntries, {
          scope: auditState.scope,
          search: auditState.search,
          actionGroup: auditState.actionGroup,
          actor: auditState.actor,
          dateRange: auditState.dateRange,
          dateFrom: auditState.dateFrom,
          dateTo: auditState.dateTo,
          page: auditState.page,
          pageSize: auditState.pageSize
        });
        auditState.page = result.page;

        // Populate actor dropdown dynamically from actual logs (never hardcoded)
        if (actorSelect) {
          let prevVal = auditState.actor;
          let actorOptions = ['<option value="ALL">Tất cả người thực hiện</option>'].concat(
            result.actors.map(function(a) {
              let roleSuffix = a.role === 'ADMIN' ? ' (Quản trị)' : (a.role === 'SYSTEM' ? ' (Hệ thống)' : '');
              return `<option value="${escapeHtml(a.name)}">${escapeHtml(a.name + roleSuffix)}</option>`;
            })
          );
          actorSelect.innerHTML = actorOptions.join('');
          if (prevVal !== 'ALL' && !result.actors.some(function(a) { return a.name === prevVal; })) {
            auditState.actor = 'ALL';
            actorSelect.value = 'ALL';
          } else {
            actorSelect.value = prevVal;
          }
        }

        syncAuditToolbarInputs();

        if (resetBtn) resetBtn.hidden = !result.hasActiveFilters;
        if (chipsBox) {
          chipsBox.hidden = !result.hasActiveFilters;
          chipsBox.innerHTML = result.activeFilterChips.map(function(c) {
            return `
              <span class="adm-audit-chip">
                <span>${escapeHtml(c.label)}</span>
                <button type="button" class="adm-audit-chip__remove" data-audit-remove-chip="${escapeHtml(c.key)}" aria-label="Bỏ điều kiện ${escapeHtml(c.label)}">&times;</button>
              </span>
            `;
          }).join('');
        }

        // Empty state 1: No logs recorded at all
        if (result.totalAll === 0) {
          tableWrap.hidden = true;
          pagBar.hidden = true;
          if (mobileList) mobileList.innerHTML = '';
          stateBox.hidden = false;
          stateBox.innerHTML = `
            <div class="adm-audit-state__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
            </div>
            <h3 class="adm-audit-state__title">Chưa có hoạt động nào được ghi nhận.</h3>
            <p class="adm-audit-state__desc">Mọi thay đổi từ quản trị viên và thành viên trên AuctionEngine sẽ tự động hiển thị tại đây.</p>
          `;
          return;
        }

        // Empty state 2: No matching rows for active filters
        if (result.total === 0) {
          tableWrap.hidden = true;
          pagBar.hidden = true;
          if (mobileList) mobileList.innerHTML = '';
          stateBox.hidden = false;
          stateBox.innerHTML = `
            <div class="adm-audit-state__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            </div>
            <h3 class="adm-audit-state__title">Không tìm thấy hoạt động phù hợp.</h3>
            <p class="adm-audit-state__desc">Không có bản ghi nào khớp với từ khóa hoặc bộ lọc đang chọn.</p>
            <button type="button" class="adm-audit-state__btn" data-audit-reset-all>Xóa bộ lọc</button>
          `;
          return;
        }

        // Populated state: Desktop 4-column table + Mobile card list + Pagination
        stateBox.hidden = true;
        tableWrap.hidden = false;
        pagBar.hidden = false;

        auditTbody.innerHTML = result.items.map(function(entry) {
          return `
            <tr>
              <td>
                <div class="adm-audit-time-stack" title="${escapeHtml(entry.fullTime)}">
                  <span class="adm-audit-time-clock">${escapeHtml(entry.timeText)}</span>
                  ${entry.dateText ? `<span class="adm-audit-time-date">${escapeHtml(entry.dateText)}</span>` : ''}
                </div>
              </td>
              <td>
                <span class="adm-audit-action" title="${escapeHtml(entry.actionLabel)}">
                  <span class="adm-audit-action__label">${escapeHtml(entry.actionLabel)}</span>
                </span>
              </td>
              <td>${renderAuditObjectMarkup(entry)}</td>
              <td>${renderAuditActorMarkup(entry)}</td>
            </tr>
          `;
        }).join('');

        if (mobileList) {
          mobileList.innerHTML = result.items.map(function(entry) {
            return `
              <article class="adm-audit-mobile-card">
                <div class="adm-audit-action">
                  <span class="adm-audit-action__label">${escapeHtml(entry.actionLabel)}</span>
                </div>
                ${renderAuditObjectMarkup(entry)}
                <div class="adm-audit-mobile-card__meta">
                  <span>${escapeHtml(entry.timeText)}${entry.dateText ? ' • ' + escapeHtml(entry.dateText) : ''}</span>
                  ${renderAuditActorMarkup(entry)}
                </div>
              </article>
            `;
          }).join('');
        }

        let countInfo = document.getElementById('adm-audit-count-info');
        let pageInfo = document.getElementById('adm-audit-page-info');
        let prevBtn = document.getElementById('adm-audit-prev');
        let nextBtn = document.getElementById('adm-audit-next');

        if (countInfo) {
          countInfo.textContent = `Hiển thị ${result.startIndex}–${result.endIndex} trong ${result.total} bản ghi`;
        }
        if (pageInfo) {
          pageInfo.textContent = `Trang ${result.page} / ${result.totalPages}`;
        }
        if (prevBtn) prevBtn.disabled = result.page <= 1;
        if (nextBtn) nextBtn.disabled = result.page >= result.totalPages;
      }

      window.adminDeleteRoom = async function(roomId) {
        let room = store.getRoom(roomId);
        let title = room ? room.title : roomId;
        const ok = await showConfirmModal({
          title: 'Xóa vĩnh viễn phiên đấu giá',
          message: 'Bạn có chắc chắn muốn xóa vĩnh viễn phiên đấu giá "' + title + '" không? Hành động này không thể hoàn tác.',
          confirmText: 'Xóa vĩnh viễn',
          cancelText: 'Hủy bỏ',
          variant: 'danger'
        });
        if (ok && store.deleteRoom(roomId)) {
          showToast('Đã Xóa Phiên', 'Phiên "' + title + '" đã được xóa khỏi hệ thống.', 'success');
          try {
        let initParams = new URLSearchParams(window.location.search);
        let initTab = initParams.get('tab');
        let initFilter = initParams.get('filter') || '';
        let initCat = initParams.get('category') || '';
        if (initTab && document.getElementById(initTab)) {
          navigateAdmin(initTab, initFilter, initCat);
        } else {
          window.refreshAdminView();
        }
      } catch (e) {
        window.refreshAdminView();
      }
        }
      };

      window.approveRoom = async function(roomId) {
        const ok = await showConfirmModal({
          title: 'Phê duyệt phiên đấu giá',
          message: 'Xác nhận phê duyệt phiên đấu giá này sang trạng thái Chờ mở (WAITING)? Người mua sẽ có thể nộp cọc và Chủ phòng được mở khóa nút Bắt đầu phiên.',
          confirmText: 'Duyệt phiên',
          cancelText: 'Hủy bỏ',
          variant: 'primary'
        });
        if (ok) {
          let res = store.approveRoom(roomId);
          if (res && res.success === false) {
            showToast('Không thể phê duyệt', res.message || 'Phiên không đủ điều kiện duyệt.', 'error');
            return;
          }
          window.refreshAdminView();
        }
      };

      window.openAdminUserLockModal = openAdminUserLockModal;
      window.toggleUserLock = function(uid) {
        openAdminUserLockModal(uid);
      };

      let isSlugManuallyEdited = false;

      function getCategoryFormElements() {
        return {
          form: document.getElementById('form-add-category'),
          nameInput: document.getElementById('cat-name-input'),
          slugInput: document.getElementById('cat-slug-input'),
          descInput: document.getElementById('cat-desc-input')
        };
      }

      function validateSingleCategoryField(fieldKey, existingCats) {
        let els = getCategoryFormElements();
        let cats = existingCats || store.getCategories();
        if (fieldKey === 'name' && els.nameInput) {
          let nameRes = validateCategoryName(els.nameInput.value, cats);
          setFieldError(els.nameInput, nameRes.valid ? '' : nameRes.message);
          return nameRes.valid;
        }
        if (fieldKey === 'slug' && els.slugInput) {
          let slugRes = validateCategorySlug(els.slugInput.value, cats);
          setFieldError(els.slugInput, slugRes.valid ? '' : slugRes.message);
          return slugRes.valid;
        }
        if (fieldKey === 'desc' && els.descInput) {
          let descRes = validateCategoryDesc(els.descInput.value);
          setFieldError(els.descInput, descRes.valid ? '' : descRes.message);
          return descRes.valid;
        }
        return true;
      }

      function bindCategoryFormValidation() {
        let els = getCategoryFormElements();
        if (!els.form || !els.nameInput || !els.slugInput || !els.descInput) return;
        if (els.form.dataset.catValBound === 'true') return;
        els.form.dataset.catValBound = 'true';

        els.nameInput.addEventListener('input', function() {
          if (!isSlugManuallyEdited) {
            els.slugInput.value = slugifyCategoryName(els.nameInput.value);
            if (els.slugInput.classList.contains('is-invalid')) {
              validateSingleCategoryField('slug');
            }
          }
          if (els.nameInput.classList.contains('is-invalid')) {
            validateSingleCategoryField('name');
          }
        });

        els.nameInput.addEventListener('blur', function() {
          let normalized = normalizeCategoryName(els.nameInput.value);
          if (els.nameInput.value !== normalized) {
            els.nameInput.value = normalized;
          }
          if (!isSlugManuallyEdited) {
            els.slugInput.value = slugifyCategoryName(normalized);
            if (els.slugInput.classList.contains('is-invalid')) {
              validateSingleCategoryField('slug');
            }
          }
          validateSingleCategoryField('name');
        });

        els.slugInput.addEventListener('input', function() {
          isSlugManuallyEdited = els.slugInput.value.trim().length > 0;
          if (els.slugInput.classList.contains('is-invalid')) {
            validateSingleCategoryField('slug');
          }
        });

        els.slugInput.addEventListener('blur', function() {
          let trimmedSlug = els.slugInput.value.trim();
          if (els.slugInput.value !== trimmedSlug) {
            els.slugInput.value = trimmedSlug;
          }
          validateSingleCategoryField('slug');
        });

        els.descInput.addEventListener('input', function() {
          if (els.descInput.classList.contains('is-invalid')) {
            validateSingleCategoryField('desc');
          }
        });

        els.descInput.addEventListener('blur', function() {
          let trimmedDesc = els.descInput.value.trim();
          if (els.descInput.value !== trimmedDesc) {
            els.descInput.value = trimmedDesc;
          }
          validateSingleCategoryField('desc');
        });
      }

      bindCategoryFormValidation();

      window.saveNewCategory = function(e) {
        e.preventDefault();
        let els = getCategoryFormElements();
        if (!els.nameInput || !els.slugInput || !els.descInput) return;

        let normalizedName = normalizeCategoryName(els.nameInput.value);
        let trimmedSlug = els.slugInput.value.trim();
        let trimmedDesc = els.descInput.value.trim();

        els.nameInput.value = normalizedName;
        els.slugInput.value = trimmedSlug;
        els.descInput.value = trimmedDesc;

        let existingCats = store.getCategories();
        let validation = validateCategoryForm(
          { name: normalizedName, slug: trimmedSlug, desc: trimmedDesc },
          existingCats
        );

        setFieldError(els.nameInput, validation.errors.name);
        setFieldError(els.slugInput, validation.errors.slug);
        setFieldError(els.descInput, validation.errors.desc);

        if (!validation.valid) {
          let firstInvalid = validation.errors.name
            ? els.nameInput
            : validation.errors.slug
              ? els.slugInput
              : els.descInput;
          if (firstInvalid) firstInvalid.focus();
          return;
        }

        let result = store.addCategory(validation.data);
        if (!result || result.success === false) {
          if (result && result.errors) {
            setFieldError(els.nameInput, result.errors.name || '');
            setFieldError(els.slugInput, result.errors.slug || '');
            setFieldError(els.descInput, result.errors.desc || '');
          }
          if (window.showToast) {
            window.showToast('Không Thể Thêm Danh Mục', (result && result.message) || 'Vui lòng kiểm tra lại thông tin.', 'error');
          }
          return;
        }

        els.nameInput.value = '';
        els.slugInput.value = '';
        els.descInput.value = '';
        isSlugManuallyEdited = false;
        clearContainerValidation(els.form);

        if (window.showToast) window.showToast('Thêm Danh Mục Thành Công', 'Danh mục mới đã được tạo.', 'success');
        try {
        let initParams = new URLSearchParams(window.location.search);
        let initTab = initParams.get('tab');
        let initFilter = initParams.get('filter') || '';
        let initCat = initParams.get('category') || '';
        if (initTab && document.getElementById(initTab)) {
          navigateAdmin(initTab, initFilter, initCat);
        } else {
          window.refreshAdminView();
        }
      } catch (err) {
        window.refreshAdminView();
      }
      };

      window.deleteCategory = async function(slug) {
        const ok = await showConfirmModal({
          title: 'Xóa danh mục',
          message: 'Xác nhận xóa danh mục này khỏi hệ thống?',
          confirmText: 'Xóa danh mục',
          cancelText: 'Hủy bỏ',
          variant: 'danger'
        });
        if (ok) {
          store.deleteCategory(slug);
          try {
        let initParams = new URLSearchParams(window.location.search);
        let initTab = initParams.get('tab');
        let initFilter = initParams.get('filter') || '';
        let initCat = initParams.get('category') || '';
        if (initTab && document.getElementById(initTab)) {
          navigateAdmin(initTab, initFilter, initCat);
        } else {
          window.refreshAdminView();
        }
      } catch (e) {
        window.refreshAdminView();
      }
        }
      };

      try {
        let initParams = new URLSearchParams(window.location.search);
        let initTab = initParams.get('tab');
        let initFilter = initParams.get('filter') || '';
        let initCat = initParams.get('category') || '';
        if (initTab && document.getElementById(initTab)) {
          navigateAdmin(initTab, initFilter, initCat);
        } else {
          window.refreshAdminView();
        }
      } catch (e) {
        window.refreshAdminView();
      }

      if (store && typeof store.subscribe === 'function') {
        store.subscribe(window.refreshAdminView);
      }
      window.addEventListener('aurelia:rooms-updated', window.refreshAdminView);
      window.addEventListener('storage', window.refreshAdminView);
    })();