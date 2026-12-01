/**
 * AUCTION ENGINE - PAGE ENTRY: ADMIN
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/admin.css';

import { AureliaApp } from '../core/state.js';
import { authService } from '../core/auth.js';
import { showToast, showConfirmModal, getLotStatus, maskSecureEmail, generateFallbackSVG } from '../core/utils.js';
import { formatCurrency, formatUSD, formatCountdown, formatDate } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { initMobileNavSheet, setMenuBadgeCount } from '../components/mobile-nav-sheet.js';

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
        window.location.replace('welcome.html?redirect=admin.html');
      } else {
        try {
          var u = AureliaApp.getCurrentUser();
          if (u.role !== 'admin' && !u.isAdmin && u.uid !== 'usr-thang-6651' && u.paddleId !== '#PD-6651') {
            window.location.replace('index.html');
          }
        } catch(e) {}
      }
    })();

// =========================================
(function() {
      var store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      // Bảo vệ phân quyền Quản trị viên (Super Admin)
      var currUser = store.getCurrentUser();
      if (!currUser || (!currUser.isAdmin && currUser.role !== 'admin')) {
        if (currUser) window.location.replace('index.html');
        return;
      }

      var mobileAdminNav = initMobileNavSheet({
        layoutSelector: '.admin-layout',
        sidebarSelector: '.admin-sidebar',
        itemSelector: '.admin-menu-item',
        badgeSelector: '.admin-badge',
        sheetTitle: 'Điều Hướng Quản Trị',
        triggerHint: 'Mục quản trị',
      });

      // Tab switcher
      function switchAdminTab(tabId) {
        document.querySelectorAll('.admin-menu-item').forEach(function(item) {
          item.classList.toggle('active', item.getAttribute('data-tab') === tabId);
        });
        document.querySelectorAll('.admin-panel').forEach(function(panel) {
          panel.classList.toggle('active', panel.id === tabId);
        });
        mobileAdminNav.sync();
      }

      document.querySelectorAll('.admin-menu-item').forEach(function(item) {
        item.addEventListener('click', function() {
          switchAdminTab(this.getAttribute('data-tab'));
        });
      });

      window.refreshAdminView = function() {
        var rooms = store.getRooms();
        var users = store.getUsers();
        var cats = store.getCategories ? store.getCategories() : [];
        var logs = store.getAuditLogs ? store.getAuditLogs() : [];
        var txs = JSON.parse(store.sharedMemory?.get('adminTransactions') || '[]');

        const sold = rooms.filter(room => room.settleOutcome === 'SOLD');
        document.getElementById('kpi-gmv').textContent = store.formatCurrency(sold.reduce((sum,r)=>sum+r.finalPrice,0));
        document.getElementById('kpi-escrow').textContent = store.formatCurrency(users.reduce((sum,u)=>sum+u.walletEscrow,0));
        document.getElementById('category-volume').textContent = sold.length ? cats.map(cat => cat.name + ' · ' + store.formatCurrency(sold.filter(r=>r.category===cat.slug).reduce((sum,r)=>sum+r.finalPrice,0))).join('   /   ') : 'Chưa có phiên bán thành công.';

        document.getElementById('kpi-auctions').textContent = rooms.length + ' Phiên';
        document.getElementById('kpi-users').textContent = users.length + ' Thành viên';
        var pending = rooms.filter(function(r) { return r.status === 'PENDING_APPROVAL'; }).length;
        setMenuBadgeCount(document.getElementById('adm-pending-count'), pending);
        setMenuBadgeCount(document.getElementById('adm-users-count'), users.length);
        setMenuBadgeCount(document.getElementById('adm-cats-count'), cats.length);

        // 2. Auctions Management
        var aucTbody = document.getElementById('adm-auctions-tbody');
        if (aucTbody) {
          aucTbody.innerHTML = rooms.map(function(r) {
            var statusBadge = '';
            if (r.status === 'PENDING_APPROVAL') {
              statusBadge = '<span class="badge" style="background:#FEF3C7;color:#D97706;font-size:0.65rem;font-weight:700;">CHỜ DUYỆT</span>';
            } else if (r.status === 'LIVE') {
              statusBadge = '<span class="badge badge--live" style="font-size:0.65rem;">LIVE</span>';
            } else if (r.status === 'REJECTED') {
              statusBadge = '<span class="badge" style="background:#FEE2E2;color:#DC2626;font-size:0.65rem;">BỊ TỪ CHỐI</span>';
            } else {
              statusBadge = '<span class="badge" style="background:#F1F5F9;color:#64748B;font-size:0.65rem;">' + r.status + '</span>';
            }

            return `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px;">
                  <strong style="font-size:0.85rem;color:var(--text-primary);display:block;">${r.title}</strong>
                  <span style="font-size:0.72rem;color:var(--text-muted);font-family:var(--font-mono);">LOT #${r.lotNumber || '---'} &bull; PIN #${r.roomPin || r.roomId} &bull; ${r.categoryName || 'Tài sản'}</span>
                </td>
                <td style="padding: 12px 18px; color: var(--text-secondary);">${r.sellerName || 'Phạm Ngọc Thắng'} (${r.sellerPaddleId || '#PD-6651'})</td>
                <td style="padding: 12px 18px; text-align: right; font-family: var(--font-mono); font-weight: 700; color: #059669;">${store.formatCurrency(r.startPrice)}</td>
                <td style="padding: 12px 18px; text-align: center;">${statusBadge}</td>
                <td style="padding: 12px 18px; text-align: right;">
                  <div style="display: flex; justify-content: flex-end; gap: 6px;">
                    ${r.status === 'PENDING_APPROVAL' || r.status === 'REJECTED' ? `
                      <button type="button" class="btn btn-primary" style="font-size: 0.72rem; padding: 4px 10px;" onclick="window.approveRoom('${r.roomId}')">Duyệt Phiên</button>
                    ` : ''}
                    ${r.status !== 'REJECTED' ? `
                      <button type="button" class="btn btn-outline" style="font-size: 0.72rem; padding: 4px 8px; color: #DC2626; border-color: rgba(220,38,38,0.3);" onclick="window.openAdminRejectModal('${r.roomId}')">Từ Chối</button>
                    ` : ''}
                    <a href="live-room.html?room=${r.roomPin || r.roomId}" class="btn btn-outline" style="font-size: 0.72rem; padding: 4px 8px;">Xem</a>
                    <button type="button" class="btn btn-outline" style="font-size: 0.72rem; padding: 4px 8px; color: #DC2626; border-color: #DC2626; background: rgba(220,38,38,0.08); font-weight: 700;" onclick="window.adminDeleteRoom('${r.roomId}')" title="Xóa vĩnh viễn phiên đấu giá này">🗑️ Xóa</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('');
        }

        // 3. Users Management
        var userTbody = document.getElementById('adm-users-tbody');
        if (userTbody) {
          userTbody.innerHTML = users.map(function(u) {
            var isLocked = u.isLocked === true;
            return `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px;">
                  <strong style="font-size:0.85rem;color:var(--text-primary);display:block;">${u.fullName}</strong>
                  <span style="font-size:0.72rem;color:var(--text-muted);">${u.email}</span>
                </td>
                <td style="padding: 12px 18px; font-family: var(--font-mono); font-weight: 700; color: #059669;">${u.paddleId}</td>
                <td style="padding: 12px 18px; text-align: right; font-family: var(--font-mono); font-weight: 700;">${store.formatCurrency(u.walletAvailable || 0)}</td>
                <td style="padding: 12px 18px; text-align: center;">
                  <span class="badge ${isLocked ? 'badge--ended' : 'badge--live'}" style="font-size: 0.65rem;">
                    ${isLocked ? 'ĐÃ KHÓA' : 'HOẠT ĐỘNG'}
                  </span>
                </td>
                <td style="padding: 12px 18px; text-align: right;">
                  <button type="button" class="btn btn-outline" style="font-size: 0.72rem; padding: 4px 10px; color:${isLocked ? '#059669' : '#DC2626'}; border-color:${isLocked ? '#059669' : 'rgba(220,38,38,0.3)'};" onclick="window.toggleUserLock('${u.uid}')">
                    ${isLocked ? 'Mở Khóa' : 'Khóa Tài Khoản'}
                  </button>
                </td>
              </tr>
            `;
          }).join('');
        }

        // 4. Categories Management
        var catsTbody = document.getElementById('adm-cats-tbody');
        if (catsTbody) {
          catsTbody.innerHTML = cats.map(function(c) {
            return `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px; font-weight: 700; color: var(--text-primary);">${c.name}</td>
                <td style="padding: 12px 18px; font-family: var(--font-mono); color: var(--text-muted);">${c.slug}</td>
                <td style="padding: 12px 18px; color: var(--text-secondary);">${c.desc}</td>
                <td style="padding: 12px 18px; text-align: right;">
                  <button type="button" class="btn btn-outline" style="font-size: 0.72rem; padding: 3px 8px; color: #DC2626;" onclick="window.deleteCategory('${c.slug}')">Xóa</button>
                </td>
              </tr>
            `;
          }).join('');
        }

        // 5. Compliance List
        var compList = document.getElementById('adm-compliance-list');
        if (compList) {
          const rejected = rooms.filter(room => room.status === 'REJECTED');
          compList.textContent = rejected.length ? rejected.map(room => room.title + ' — ' + (room.rejectionReason || 'Đã từ chối')).join(' · ') : 'Chưa có phiên bị từ chối.';
        }

        // 6. Transactions Ledger
        var txTbody = document.getElementById('adm-tx-tbody');
        if (txTbody) {
          txTbody.innerHTML = txs.map(function(t) {
            return `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px; font-family: var(--font-mono); font-weight: 700;">${t.id}</td>
                <td style="padding: 12px 18px; font-weight: 600; color: var(--text-primary);">${t.type}</td>
                <td style="padding: 12px 18px; text-align: right; font-family: var(--font-mono); font-weight: 700; color: #059669;">${store.formatCurrency(t.amount)}</td>
                <td style="padding: 12px 18px; font-size: 0.78rem; color: var(--text-muted);">${new Date(t.timestamp).toLocaleString('vi-VN')}</td>
                <td style="padding: 12px 18px; color: var(--text-secondary);">${t.desc}</td>
              </tr>
            `;
          }).join('');
        }

        // 7. Audit Trail
        var auditTbody = document.getElementById('adm-audit-tbody');
        if (auditTbody) {
          auditTbody.innerHTML = logs.map(function(l) {
            return `
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px; font-size: 0.78rem; color: var(--text-muted); font-family: var(--font-mono);">${l.timestamp}</td>
                <td style="padding: 12px 18px; font-weight: 700; color: #059669;">${l.action}</td>
                <td style="padding: 12px 18px; color: var(--text-primary);">${l.detail}</td>
                <td style="padding: 12px 18px; color: var(--text-muted); font-family: var(--font-mono); font-weight: 600;">${l.actor}</td>
              </tr>
            `;
          }).join('');
        }
        mobileAdminNav.sync();
      };

      window.adminDeleteRoom = async function(roomId) {
        var room = store.getRoom(roomId);
        var title = room ? room.title : roomId;
        const ok = await showConfirmModal({
          title: 'Xóa vĩnh viễn phiên đấu giá',
          message: 'Bạn có chắc chắn muốn xóa vĩnh viễn phiên đấu giá "' + title + '" không? Hành động này không thể hoàn tác.',
          confirmText: 'Xóa vĩnh viễn',
          cancelText: 'Hủy bỏ',
          variant: 'danger'
        });
        if (ok && store.deleteRoom(roomId)) {
          showToast('Đã Xóa Phiên', 'Phiên "' + title + '" đã được xóa khỏi hệ thống.', 'success');
          window.refreshAdminView();
        }
      };

      window.approveRoom = async function(roomId) {
        const ok = await showConfirmModal({
          title: 'Phê chuẩn phiên đấu giá',
          message: 'Xác nhận phê chuẩn phiên đấu giá này lên sàn chính thức?',
          confirmText: 'Phê chuẩn',
          cancelText: 'Hủy bỏ',
          variant: 'primary'
        });
        if (ok) {
          store.approveRoom(roomId);
          window.refreshAdminView();
        }
      };

      window.toggleUserLock = function(uid) {
        store.toggleUserLock(uid);
        window.refreshAdminView();
      };

      window.saveNewCategory = function(e) {
        e.preventDefault();
        var name = document.getElementById('cat-name-input').value;
        var slug = document.getElementById('cat-slug-input').value;
        var desc = document.getElementById('cat-desc-input').value;
        store.addCategory({ name: name, slug: slug, desc: desc });
        document.getElementById('cat-name-input').value = '';
        document.getElementById('cat-slug-input').value = '';
        document.getElementById('cat-desc-input').value = '';
        if (window.showToast) window.showToast('Thêm Danh Mục Thành Công', 'Danh mục mới đã được tạo.', 'success');
        window.refreshAdminView();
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
          window.refreshAdminView();
        }
      };

      window.refreshAdminView();

      if (store && typeof store.subscribe === 'function') {
        store.subscribe(window.refreshAdminView);
      }
    })();