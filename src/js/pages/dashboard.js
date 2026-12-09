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
import { authService } from '../core/auth.js';
import { showToast, showConfirmModal, getLotStatus, maskSecureEmail, generateFallbackSVG } from '../core/utils.js';
import { catalogPhoto } from '../core/catalog-photo.js';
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
        window.location.replace('welcome.html?redirect=dashboard.html');
      }
    })();

// =========================================
(function() {
      var store = window.AureliaApp || window.AuctionStore;
      if (!store) return;

      // Tab switcher
      var mobileDashNav = initMobileNavSheet({ layoutSelector: '.dash-layout', sidebarSelector: '.dash-sidebar', itemSelector: '.dash-menu-item', badgeSelector: '.dash-menu-badge', sheetTitle: 'Không Gian Cá Nhân', triggerHint: 'Mục đang xem' });
      function switchTab(tabId) {
        document.querySelectorAll('.dash-menu-item').forEach(function(item) {
          item.classList.toggle('active', item.getAttribute('data-tab') === tabId);
        });
        document.querySelectorAll('.dash-panel').forEach(function(panel) {
          panel.classList.toggle('active', panel.id === tabId);
        });
        try { history.replaceState(null, '', 'dashboard.html?tab=' + tabId.replace('tab-', '')); } catch(e) {} if (typeof mobileDashNav !== 'undefined') mobileDashNav.sync();
        updateDashboardData();
      }

      window.switchTab = switchTab;

      document.querySelectorAll('.dash-menu-item').forEach(function(item) {
        item.addEventListener('click', function() {
          switchTab(this.getAttribute('data-tab'));
        });
      });

      // Parse initial query param tab
      var urlParams = new URLSearchParams(window.location.search);
      var initialTab = urlParams.get('tab');
      if (initialTab) {
        switchTab('tab-' + initialTab);
      }

      function updateDashboardData() {
        var user = store.getCurrentUser();
        if (!user) {
          window.location.href = 'index.html?modal=auth';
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
        var elName = document.getElementById('dash-user-name');
        if (elName) elName.textContent = user.fullName || 'Thành Viên';
        var elPaddle = document.getElementById('dash-user-paddle');
        if (elPaddle) elPaddle.textContent = user.paddleId || '#PD-0000';

        var elAvatar = document.getElementById('dash-user-avatar');
        if (elAvatar) elAvatar.src = user.avatar || defaultAvatar;
        var preview = document.getElementById('prof-current-avatar-preview');
        if (preview) preview.src = user.avatar || defaultAvatar;
        document.querySelectorAll('.profile-avatar-option').forEach(function(option) {
          option.setAttribute('aria-pressed', String(option.firstElementChild.src === user.avatar));
        });
        var elRoleBadge = document.getElementById('dash-user-role-badge');
        if (elRoleBadge) {
          if (user.role === 'admin' || user.isAdmin) {
            elRoleBadge.innerHTML = '<svg viewBox="0 0 24 24" style="width: 12px; height: 12px; stroke: #FFF; fill: none; stroke-width: 2.2; flex-shrink: 0;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg> <span>QUẢN TRỊ VIÊN HỆ THỐNG (SUPER ADMIN)</span>';
          } else {
            elRoleBadge.textContent = 'THÀNH VIÊN ĐẤU GIÁ (MEMBER)';
          }
        }
        var elAdminBtn = document.getElementById('dash-btn-admin');
        if (elAdminBtn) {
          elAdminBtn.style.display = (user.role === 'admin' || user.isAdmin) ? 'inline-flex' : 'none';
        }
        var elCredit = document.getElementById('dash-user-credit');
        if (elCredit) {
          var cred = user.creditLimit || (user.walletAvailable ? user.walletAvailable * 2 : 5000000000);
          elCredit.textContent = store.formatCurrency(cred);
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
        var avail = user.walletAvailable || 0;
        var locked = user.walletEscrow || 0;
        var total = avail + locked;

        var elAvail = document.getElementById('wallet-val-available');
        if (elAvail) elAvail.textContent = store.formatCurrency(avail);
        var elLocked = document.getElementById('wallet-val-locked');
        if (elLocked) elLocked.textContent = store.formatCurrency(locked);
        var elTotal = document.getElementById('wallet-val-total');
        if (elTotal) elTotal.textContent = store.formatCurrency(total);

        // 3. Top-up & Withdraw Cash Flow Ledger (Real Transactions)
        var txs = store.getTransactions ? store.getTransactions().filter(function(t) { 
          return (t.type === 'TOPUP' || t.type === 'WITHDRAW') && (!t.uid || t.uid === user.uid); 
        }) : [];
        var topupTbody = document.getElementById('dash-topup-tbody');
        if (topupTbody) {
          if (txs.length === 0) {
            topupTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted);">Chưa có giao dịch nạp hoặc rút tiền nào.</td></tr>';
          } else {
            topupTbody.innerHTML = txs.map(function(t) {
              var isWithdraw = t.type === 'WITHDRAW';
              var sign = isWithdraw ? '-' : '+';
              var color = isWithdraw ? '#EF4444' : '#10B981';
              var methodText = t.method || (isWithdraw ? 'Rút về tài khoản ngân hàng chính chủ' : 'Chuyển khoản Ngân hàng (Vietcombank)');
              return `
                <tr style="border-bottom: 1px solid var(--border-color);">
                  <td style="padding: 12px 18px; font-family: var(--font-mono); font-weight: 700; color: var(--text-primary);">${t.id}</td>
                  <td style="padding: 12px 18px; color: var(--text-secondary);">${methodText}</td>
                  <td style="padding: 12px 18px; text-align: right; font-family: var(--font-mono); font-weight: 800; color: ${color};">${sign}${store.formatCurrency(t.amount)}</td>
                  <td style="padding: 12px 18px; font-size: 0.78rem; color: var(--text-muted);">${new Date(t.timestamp).toLocaleString('vi-VN')}</td>
                  <td style="padding: 12px 18px; text-align: center;"><span class="badge" style="background: rgba(16, 185, 129, 0.15); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.3); font-size: 0.65rem; font-weight: 700;">THÀNH CÔNG</span></td>
                </tr>
              `;
            }).join('');
          }
        }

        // 4. Đặt Cọc & Hoàn Tiền 100% (Bug 14 / Bug 15)
        var deposits = (store.getDeposits ? store.getDeposits() : []).filter(function(d) { return d.uid === user.uid || d.paddleId === user.paddleId; });
        var escrowTbody = document.getElementById('dash-escrow-tbody');
        if (escrowTbody) {
          if (deposits.length === 0) {
            escrowTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted);">Bạn chưa có giao dịch ký quỹ nào.</td></tr>';
          } else {
            var rows = [];
            deposits.forEach(function(d) {
              var room = store.getRoom(d.roomId);
              var pin = d.roomPin || (room ? room.roomPin : '---');
              var title = room ? room.title : ('Phiên #' + pin);
              
              // Row 1: Đặt cọc ký quỹ 15%
              rows.push(`
                <tr style="border-bottom: 1px solid var(--border-color);">
                  <td style="padding: 12px 18px; font-weight: 700; color: var(--text-primary);">${title}</td>
                  <td style="padding: 12px 18px; font-family: var(--font-mono); font-weight: 600;">#${pin}</td>
                  <td style="padding: 12px 18px; text-align: right; font-family: var(--font-mono); font-weight: 800; color: #EF4444;">-${store.formatCurrency(d.amount)}</td>
                  <td style="padding: 12px 18px; text-align: center;">
                    <span class="badge badge--waiting" style="font-size:0.65rem;">KÝ QUỸ 15%</span>
                  </td>
                  <td style="padding: 12px 18px; text-align: right;">
                    <a href="live-room.html?room=${pin}" class="btn btn-outline" style="font-size: 0.72rem; padding: 4px 8px;">Vào Phòng</a>
                  </td>
                </tr>
              `);

              // Row 2: Tự động sinh dòng +X ₫ | ĐÃ HOÀN TIỀN CỌC 100% VỀ TÀI KHOẢN (Bug 14 / Bug 15)
              if (d.status === 'REFUNDED' || (room && (room.status === 'ENDED' || ((typeof getLotStatus === 'function') && getLotStatus(room) === 'ENDED')) && room.winnerUid !== user.uid)) {
                rows.push(`
                  <tr style="border-bottom: 1px solid var(--border-color); background: rgba(5,150,105,0.03);">
                    <td style="padding: 12px 18px; font-weight: 700; color: #059669; padding-left: 28px;">
                      ↳ + ${store.formatCurrency(d.amount)} | ĐÃ HOÀN TIỀN CỌC 100% VỀ TÀI KHOẢN (Kết thúc phiên #${pin})
                    </td>
                    <td style="padding: 12px 18px; font-family: var(--font-mono); font-weight: 600;">#${pin}</td>
                    <td style="padding: 12px 18px; text-align: right; font-family: var(--font-mono); font-weight: 800; color: #059669;">+${store.formatCurrency(d.amount)}</td>
                    <td style="padding: 12px 18px; text-align: center;">
                      <span class="badge badge--live" style="font-size:0.65rem; background: #059669; color: #FFF;">ĐÃ HOÀN CỌC 100%</span>
                    </td>
                    <td style="padding: 12px 18px; text-align: right;">
                      <span style="font-size: 0.75rem; color: #059669; font-weight: 700;">ĐÃ HOÀN TẤT</span>
                    </td>
                  </tr>
                `);
              }
            });
            escrowTbody.innerHTML = rows.join('');
          }
          var badgeEscrow = document.getElementById('badge-escrow-count');
          setMenuBadgeCount(badgeEscrow, deposits.length);
        }

        // 5. Active auctions
        var activeRooms = store.getUserActiveLots ? store.getUserActiveLots() : [];
        var activeGrid = document.getElementById('dash-active-grid');
        if (activeGrid) {
          if (activeRooms.length === 0) {
            activeGrid.innerHTML = '<div style="color:var(--text-muted);padding:36px;text-align:center;grid-column:1/-1;background:var(--bg-surface);border:1px dashed var(--border-color);border-radius:var(--radius-md);">Hiện tại bạn chưa đặt giá phiên nào đang mở sàn. <a href="auctions.html" style="color:#059669;font-weight:700;">Khám phá ngay &rarr;</a></div>';
          } else {
            activeGrid.innerHTML = activeRooms.map(function(r) {
              var isLeader = r.leaderUid === user.uid || r.leaderPaddleId === user.paddleId;
              var img = (r.images && r.images[0]) ? catalogPhoto(r.images[0]) : generateFallbackSVG(r.title, r.categoryName);
              if (!img.startsWith('data:image/') && !img.startsWith('http') && !img.startsWith('assets/') && !img.startsWith('/assets/')) {
                img = generateFallbackSVG(r.title, r.categoryName);
              }
              return `
                <div style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);display:flex;flex-direction:column;justify-content:space-between;">
                  <div>
                    <div style="height:170px;position:relative;background:#0F172A;">
                      <img src="${img}" style="width:100%;height:100%;object-fit:cover;" alt="${r.title}"/>
                      <div style="position:absolute;top:10px;left:10px;">
                        <span class="badge ${isLeader ? 'badge--live' : 'badge--waiting'}" style="font-size:0.68rem;font-weight:700;">
                          ${isLeader ? 'BẠN ĐANG DẪN ĐẦU' : 'BỊ VƯỢT GIÁ'}
                        </span>
                      </div>
                      <div style="position:absolute;bottom:10px;right:10px;background:rgba(15,23,42,0.85);backdrop-filter:blur(4px);padding:3px 8px;border-radius:4px;color:#FFF;font-size:0.7rem;font-family:var(--font-mono);font-weight:700;">
                        PIN #${r.roomPin || r.roomId}
                      </div>
                    </div>
                    <div style="padding:16px;">
                      <h4 style="font-size:0.95rem;font-weight:700;margin:0 0 6px 0;color:var(--text-primary);line-height:1.35;">${r.title}</h4>
                      <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:8px;">
                        Giá hiện tại: <strong class="font-mono text-emerald price-val">${store.formatCurrency(r.currentPrice || r.startPrice)}</strong>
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
          var badgeActive = document.getElementById('badge-active-count');
          setMenuBadgeCount(badgeActive, activeRooms.length);
        }

        // 6. Watchlist
        var watchedRooms = store.getWatchedRooms ? store.getWatchedRooms() : [];
        var watchGrid = document.getElementById('dash-watchlist-grid');
        var watchEmpty = document.getElementById('dash-watchlist-empty');
        if (watchGrid) {
          if (watchedRooms.length === 0) {
            watchGrid.innerHTML = '';
            if (watchEmpty) watchEmpty.style.display = 'block';
          } else {
            if (watchEmpty) watchEmpty.style.display = 'none';
            watchGrid.innerHTML = watchedRooms.map(function(r) {
              var img = (r.images && r.images[0]) ? catalogPhoto(r.images[0]) : generateFallbackSVG(r.title, r.categoryName);
              if (!img.startsWith('data:image/') && !img.startsWith('http') && !img.startsWith('assets/') && !img.startsWith('/assets/')) {
                img = generateFallbackSVG(r.title, r.categoryName);
              }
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
                      <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">${r.categoryName || 'Tài sản giám định'}</div>
                      <h4 style="font-size:0.95rem;font-weight:700;color:var(--text-primary);margin:0 0 8px 0;line-height:1.35;">${r.title}</h4>
                      <div style="font-size:0.78rem;color:var(--text-muted);">
                        Giá hiện tại: <strong class="font-mono text-emerald price-val">${store.formatCurrency(r.currentPrice || r.startPrice)}</strong>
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
          var badgeWatch = document.getElementById('badge-watchlist-count');
          setMenuBadgeCount(badgeWatch, watchedRooms.length);
        }

        // 7. Won lots
        var wonLots = store.getUserWonLots ? store.getUserWonLots() : [];
        var wonGrid = document.getElementById('dash-won-grid');
        if (wonGrid) {
          wonGrid.innerHTML = wonLots.map(function(r) {
            var isPaid = r.isFullyPaid === true;
            var img = (r.images && r.images[0]) ? catalogPhoto(r.images[0]) : generateFallbackSVG(r.title, r.categoryName);
            return `
              <div style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:var(--radius-md);padding:22px;box-shadow:var(--shadow-card);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:18px;">
                <div style="display:flex;align-items:center;gap:16px;">
                  <img src="${img}" style="width:84px;height:84px;border-radius:8px;object-fit:cover;border:1px solid var(--border-color);" alt=""/>
                  <div>
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                      <span class="badge badge--live" style="font-size:0.65rem;">TRÚNG ĐẤU GIÁ</span>
                      <span style="font-size:0.72rem;font-family:var(--font-mono);color:var(--text-muted);">LOT #${r.lotNumber || '112'} &bull; PIN #${r.roomPin || '192834'}</span>
                    </div>
                    <h4 style="font-size:1.05rem;font-weight:700;color:var(--text-primary);margin:0 0 4px 0;">${r.title}</h4>
                    <div style="font-size:0.8rem;color:var(--text-secondary);">
                      Giá gõ búa: <strong class="font-mono text-emerald price-val">${store.formatCurrency(r.currentPrice || r.startPrice)}</strong>${isPaid ? '' : ' &bull;'} 
                      ${isPaid ? '' : 'Trạng thái: <strong style="color:#DC2626;">Chờ tất toán số tiền còn lại (85%)</strong>'}
                    </div>
                  </div>
                </div>

                <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                  <span class="${isPaid ? 'dash-won-status-label' : 'dash-won-status-label dash-won-status-label--pending'}">
                    ${isPaid ? '✓ Đã tất toán &bull; Đã cấp chứng thư sở hữu' : 'Chờ tất toán phần còn lại (85%)'}
                  </span>
                  <a href="live-room.html?room=${r.roomPin || r.roomId}" class="btn btn-outline" style="font-size:0.75rem;padding:6px 12px;text-decoration:none;">Xem Lại Phòng &rarr;</a>
                </div>
              </div>
            `;
          }).join('');
          var badgeWon = document.getElementById('badge-won-count');
          setMenuBadgeCount(badgeWon, wonLots.length); if (typeof mobileDashNav !== 'undefined') mobileDashNav.sync();
        }

        // 8. Vault Inventory
        var vaultItems = store.getUserInventory ? store.getUserInventory() : [];
        var vaultGrid = document.getElementById('dash-vault-grid');
        if (vaultGrid) {
          vaultGrid.innerHTML = vaultItems.map(function(item) {
            return `
              <div style="background:var(--bg-surface);border:1px solid var(--border-color);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);padding:18px;display:flex;flex-direction:column;justify-content:space-between;">
                <div>
                  <img src="${catalogPhoto(item.image)}" style="width:100%;height:160px;object-fit:cover;border-radius:6px;margin-bottom:12px;border:1px solid var(--border-color);" alt=""/>
                  <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;">${item.categoryName}</div>
                  <h4 style="font-size:0.95rem;font-weight:700;color:var(--text-primary);margin:4px 0 8px 0;line-height:1.35;">${item.title}</h4>
                  <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:14px;">
                    Định giá sở hữu: <strong class="font-mono text-emerald price-val">${store.formatCurrency(Number(item.acquiredPrice ?? item.estimatedValue ?? 0))}</strong>
                  </div>
                </div>
                <button type="button" class="btn btn-primary" onclick="window.executeResell('${item.lotId || item.roomId || item.id}')" style="font-size:0.78rem;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;">
                  <svg viewBox="0 0 24 24" style="width:14px;height:14px;"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
                  <span>Đưa Lên Đấu Giá Lại (Resell)</span>
                </button>
              </div>
            `;
          }).join('');
        }

        // 9. Listed lots (Seller history)
        var listedLots = store.getUserListedLots ? store.getUserListedLots() : [];
        var listContainer = document.getElementById('dash-listed-lots-list');
        if (listContainer) {
          if (!listedLots || listedLots.length === 0) {
            listContainer.innerHTML = `
              <div class="dash-listed-empty">
                <div class="dash-listed-empty__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                  </svg>
                </div>
                <div class="dash-listed-empty__title">Bạn chưa đăng bán phiên đấu giá nào</div>
                <p class="dash-listed-empty__desc">Hiện vật sau khi niêm yết sẽ được thẩm định và mở sàn trực tiếp đến các nhà sưu tầm.</p>
              </div>
            `;
          } else {
            listContainer.innerHTML = listedLots.map(function(r) {
            var effStatus = (typeof getLotStatus === 'function') ? getLotStatus(r) : r.status;
            var badgeClass = r.status === 'REJECTED'
              ? 'badge badge--rejected'
              : (effStatus === 'WAITING'
                  ? 'badge badge--waiting'
                  : (effStatus === 'ENDED' ? 'badge badge--ended' : 'badge badge--live'));
            var badgeText = r.status === 'REJECTED'
              ? 'BỊ TỪ CHỐI'
              : (r.status === 'PENDING_APPROVAL'
                  ? 'CHỜ DUYỆT / CHỜ BẮT ĐẦU'
                  : (effStatus === 'WAITING'
                      ? 'CHỜ KHAI MẠC'
                      : (effStatus === 'ENDED' ? 'ĐÃ KẾT THÚC' : 'ĐANG DIỄN RA')));
            var statusBadge = `<span class="${badgeClass} dash-listed-row__badge">${badgeText}</span>`;
            var img = (r.images && r.images[0]) ? catalogPhoto(r.images[0]) : generateFallbackSVG(r.title, r.categoryName);
            if (!img.startsWith('data:image/') && !img.startsWith('http') && !img.startsWith('assets/') && !img.startsWith('/assets/')) {
              img = generateFallbackSVG(r.title, r.categoryName);
            }
            return `
              <div class="dash-listed-row">
                <img src="${img}" class="dash-listed-row__thumb" alt=""/>
                <div class="dash-listed-row__info">
                  <div class="dash-listed-row__head">
                    <strong class="dash-listed-row__title">${r.title}</strong>
                    ${statusBadge}
                  </div>
                  <div class="dash-listed-row__meta">
                    PIN: #${r.roomPin || r.roomId} &bull; Khởi điểm: <strong class="font-mono text-emerald price-val">${store.formatCurrency(r.startPrice)}</strong>
                    ${r.rejectionReason ? ` &bull; <span class="dash-listed-row__reject">Lý do thẩm định: "${r.rejectionReason}"</span>` : ''}
                  </div>
                </div>
                <div class="dash-listed-row__action">
                  ${r.status === 'REJECTED' ? `
                    <a href="seller-studio.html?edit=${r.roomId}" class="btn btn-primary dash-listed-row__btn dash-listed-row__btn--reject">Sửa & Gửi Lại Thẩm Định</a>
                  ` : `
                    <a href="live-room.html?room=${r.roomPin || r.roomId}" class="btn btn-outline dash-listed-row__btn">Vào Phòng Phiên Này &rarr;</a>
                  `}
                </div>
              </div>
            `;
          }).join('');
          }
        }
      }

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
        var input = event.target;
        var file = input.files[0];
        var accountUid = store.getCurrentUser()?.uid;
        if (!file) return;
        input.disabled = true;
        var bitmap;
        try {
          if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
            throw new Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB.');
          }
          bitmap = await createImageBitmap(file);
          var crop = Math.min(bitmap.width, bitmap.height);
          var canvas = document.createElement('canvas');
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
          var res = store.paySettlement(roomId);
          if (res.success) {
            updateDashboardData();
            showToast('Thanh toán thành công', 'Đã hoàn tất tất toán phiên đấu giá.', 'success');
          } else {
            showToast('Thanh toán thất bại', (res && res.message) || 'Không thể thanh toán.', 'error');
          }
        }
      };

      window.executeResell = async function(lotId) {
        const ok = await showConfirmModal({
          title: 'Đăng bán lại tài sản',
          message: 'Xác nhận đưa tài sản này lên sàn đấu giá lại (Resell)?',
          confirmText: 'Đưa lên sàn',
          cancelText: 'Hủy bỏ',
          variant: 'primary'
        });
        if (ok) {
          var res = store.resellLot(lotId);
          if (res && res.success) {
            var resoldRoom = res.newRoom || res.room;
            if (resoldRoom && resoldRoom.roomPin) {
              try {
                sessionStorage.setItem('AE_HOST_ROOM_' + resoldRoom.roomPin, 'true');
                localStorage.setItem('AE_HOST_ROOM_' + resoldRoom.roomPin, 'true');
              } catch {}
            }
            updateDashboardData();
            switchTab('tab-buy-sell-history');
            showToast(
              'Đã đăng bán lại',
              resoldRoom && resoldRoom.roomPin
                ? ('Phiên #' + resoldRoom.roomPin + ' đã được mở ở trạng thái Chờ Khai Mạc trong Phiên Đăng Bán.')
                : 'Tài sản đã được đưa lên danh sách Phiên Đăng Bán.',
              'success',
              4000,
              'ae-resell-success'
            );
          } else {
            showToast('Không thể đăng bán lại', (res && res.message) || 'Vui lòng thử lại.', 'error');
          }
        }
      };

      updateDashboardData();

      if (store && typeof store.subscribe === 'function') {
        store.subscribe(updateDashboardData);
      }
    })();