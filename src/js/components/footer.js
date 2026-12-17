/**
 * AUCTION ENGINE - FOOTER COMPONENT
 * Dark Luxury Brand & Navigation Footer — concise, structured, role-aware.
 */

import { createBrandLogoSvg } from './brand-logo.js';
import { showToast, showConfirmModal } from '../core/utils.js';

let footerStoreBound = false;
let lastRenderedCanReset = null;

/**
 * Role/permission check for Admin Reset Demo utility.
 * Never hardcoded by name or personal ID.
 * - Normal users / guests: false
 * - Admin with explicit resetDemo denial (canResetDemo === false or permissions missing resetDemo): false
 * - Admin with resetDemo permission: true
 */
export function canUserResetDemo(user) {
  if (!user) return false;
  const isAdminRole = user.isAdmin === true || user.role === 'admin';
  if (!isAdminRole) return false;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes('resetDemo') || user.permissions.includes('RESET_DEMO');
  }
  if (user.permissions && typeof user.permissions === 'object') {
    return user.permissions.resetDemo === true;
  }
  if (user.canResetDemo === false) return false;
  return true;
}

function getCurrentFooterUser() {
  const store = window.AureliaApp || window.AuctionStore;
  if (!store || typeof store.getCurrentUser !== 'function') return null;
  try {
    return store.getCurrentUser();
  } catch {
    return null;
  }
}

function renderFooter() {
  const footerContainer = document.getElementById('site-footer-root');
  if (!footerContainer) return;

  const currentUser = getCurrentFooterUser();
  const showResetDemo = canUserResetDemo(currentUser);
  lastRenderedCanReset = showResetDemo;

  const adminResetUtilityHtml = showResetDemo
    ? `
      <span class="site-footer__bottom-sep" aria-hidden="true"></span>
      <button
        type="button"
        id="btn-reset-demo-auctions"
        class="site-footer__reset-btn"
        title="Khôi phục bộ phiên đấu giá mẫu về trạng thái ban đầu"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
        <span class="site-footer__reset-label">Khôi phục phiên đấu giá gốc (Reset Demo)</span>
      </button>
    `
    : '';

  footerContainer.innerHTML = `
    <footer class="site-footer" role="contentinfo">
      <div class="container container--wide">
        <div class="site-footer__grid">
          <!-- Col 1: AuctionEngine Brand & Address -->
          <div class="site-footer__brand-col">
            <a href="index.html" class="site-footer__brand-link" aria-label="AUCTIONENGINE — Trang chủ">
              ${createBrandLogoSvg('aeFtr')}
              <span class="site-footer__wordmark-wrap">
                <span class="site-footer__wordmark">AUCTION<span class="site-footer__wordmark-accent">ENGINE</span></span>
                <span class="site-footer__tagline">SÀN ĐẤU GIÁ TRỰC TUYẾN</span>
              </span>
            </a>

            <p class="site-footer__desc">
              Khám phá và tham gia các phiên đấu giá đồng hồ, siêu xe, cổ vật, thiết bị công nghệ và tác phẩm nghệ thuật trên AuctionEngine.
            </p>

            <address class="site-footer__address">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              <span>Số 108 Đại lộ Ánh Dương, Quận Trung Tâm, TP. Hồ Chí Minh</span>
            </address>
          </div>

          <!-- Col 2: Khám phá -->
          <nav class="site-footer__col" aria-label="Khám phá danh mục">
            <h4 class="site-footer__col-title">KHÁM PHÁ</h4>
            <ul class="site-footer__nav-list">
              <li><a class="site-footer__nav-link" href="auctions.html?category=watches">Đồng hồ cao cấp</a></li>
              <li><a class="site-footer__nav-link" href="auctions.html?category=hypercars">Siêu xe &amp; xe cổ điển</a></li>
              <li><a class="site-footer__nav-link" href="auctions.html?category=tech">Thiết bị công nghệ</a></li>
              <li><a class="site-footer__nav-link" href="auctions.html?category=art">Tranh nghệ thuật</a></li>
              <li><a class="site-footer__nav-link" href="auctions.html?category=antiques">Đồ cổ &amp; cổ vật</a></li>
              <li><a class="site-footer__nav-link" href="auctions.html">Tất cả phiên đấu giá</a></li>
            </ul>
          </nav>

          <!-- Col 3: Hỗ trợ & thông tin -->
          <nav class="site-footer__col" aria-label="Hỗ trợ và thông tin">
            <h4 class="site-footer__col-title">HỖ TRỢ &amp; THÔNG TIN</h4>
            <ul class="site-footer__nav-list">
              <li><a class="site-footer__nav-link" href="guide-about.html">Hướng dẫn tham gia đấu giá</a></li>
              <li><a class="site-footer__nav-link" href="guide-about.html#escrow">Quy trình ký quỹ Escrow</a></li>
              <li><a class="site-footer__nav-link" href="guide-about.html#anti-sniping">Cơ chế Anti-Sniping (+30s)</a></li>
              <li><a class="site-footer__nav-link" href="guide-about.html#appraisal">Kiểm tra thông tin vật phẩm</a></li>
              <li><a class="site-footer__nav-link" href="guide-about.html#faq">Câu hỏi thường gặp</a></li>
            </ul>
          </nav>

          <!-- Col 4: Kết nối với chúng tôi (Monochrome Social Channels) -->
          <div class="site-footer__col site-footer__social-col">
            <h4 class="site-footer__col-title">KẾT NỐI VỚI CHÚNG TÔI</h4>
            <p class="site-footer__social-desc">
              Theo dõi lịch mở sàn, câu chuyện hiện vật và thông báo chính thức từ AuctionEngine.
            </p>
            <ul class="site-footer__social-list" aria-label="Kênh mạng xã hội AuctionEngine">
              <li>
                <a class="site-footer__social-link" href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook AuctionEngine">
                  <svg class="site-footer__social-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
                  </svg>
                  <span>Facebook</span>
                </a>
              </li>
              <li>
                <a class="site-footer__social-link" href="https://instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram AuctionEngine">
                  <svg class="site-footer__social-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                  </svg>
                  <span>Instagram</span>
                </a>
              </li>
              <li>
                <a class="site-footer__social-link" href="https://x.com" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter) AuctionEngine">
                  <svg class="site-footer__social-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 4l6.8 9.2L4.2 20h1.9l5.6-6 4.5 6H20l-7.1-9.6L19.2 4h-1.9l-5.2 5.6L7.9 4H4z"></path>
                  </svg>
                  <span>X</span>
                </a>
              </li>
              <li>
                <a class="site-footer__social-link" href="https://whatsapp.com" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp AuctionEngine">
                  <svg class="site-footer__social-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                    <path d="M9.5 9.2c.2-.4.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.5-.1.7l-.5.6c-.1.1-.1.3 0 .5.4.8 1.1 1.5 1.9 1.9.2.1.4.1.5 0l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.5-.5.7-.6.3-1.4.4-2.4.1-1.9-.6-3.7-2.4-4.3-4.3-.3-1-.2-1.8.1-2.4z"></path>
                  </svg>
                  <span>WhatsApp</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <!-- Divider -> Bottom Row -->
        <div class="site-footer__bottom">
          <div class="site-footer__copy">
            &copy; 2026 AUCTIONENGINE Fine Auctions. All rights reserved.
          </div>
          <div class="site-footer__bottom-meta">
            <span class="site-footer__location">Thành phố Hồ Chí Minh - Việt Nam</span>
            ${adminResetUtilityHtml}
          </div>
        </div>
      </div>
    </footer>
  `;

  if (showResetDemo) {
    setupResetDemoAction();
  }
  ensureFooterRoleSubscription();
}

function ensureFooterRoleSubscription() {
  if (footerStoreBound) return;
  const store = window.AureliaApp || window.AuctionStore;
  if (!store || typeof store.subscribe !== 'function') return;
  footerStoreBound = true;

  store.subscribe((event) => {
    if (!event) return;
    if (
      event.type === 'USER_SWITCHED' ||
      event.type === 'USER_LOGGED_OUT' ||
      event.type === 'USER_REGISTERED' ||
      event.type === 'SERVER_SYNC'
    ) {
      const nextCanReset = canUserResetDemo(getCurrentFooterUser());
      if (nextCanReset !== lastRenderedCanReset) {
        renderFooter();
      }
    }
  });
}

function setupResetDemoAction() {
  const btn = document.getElementById('btn-reset-demo-auctions');
  if (!btn) return;
  let isResetting = false;

  btn.addEventListener('click', async () => {
    if (isResetting) return;
    const store = window.AureliaApp || window.AuctionStore;
    if (!store || typeof store.resetDemoData !== 'function') return;

    const user = getCurrentFooterUser();
    if (!canUserResetDemo(user)) {
      renderFooter();
      showToast('Không có quyền thực hiện', 'Chỉ Quản trị viên có quyền khôi phục dữ liệu demo mới có thể thực hiện thao tác này.', 'error');
      return;
    }

    const confirmed = await showConfirmModal({
      title: 'Khôi phục dữ liệu demo?',
      message:
        'Thao tác này sẽ khôi phục toàn bộ danh sách phiên đấu giá về bộ phiên mẫu ban đầu, xóa toàn bộ lượt trả giá, ký quỹ, lịch sử giao dịch, vật phẩm kho đồ, thông báo và nhật ký hệ thống, đồng thời hoàn lại tiền cọc đang tạm khóa về số dư khả dụng (các tài khoản đã đăng ký vẫn được giữ nguyên). Thao tác này không thể hoàn tác.',
      confirmText: 'Khôi phục dữ liệu',
      cancelText: 'Hủy',
      variant: 'danger'
    });
    if (!confirmed) return;

    const labelEl = btn.querySelector('.site-footer__reset-label');
    const originalLabel = labelEl ? labelEl.textContent : 'Khôi phục phiên đấu giá gốc (Reset Demo)';
    isResetting = true;
    btn.disabled = true;
    btn.classList.add('is-loading');
    if (labelEl) labelEl.textContent = 'Đang khôi phục...';

    try {
      const res = await Promise.resolve(store.resetDemoData());
      if (res && res.success) {
        showToast(
          'Khôi phục dữ liệu thành công',
          'Danh sách phiên đấu giá đã trở về bộ phiên mẫu ban đầu và tiền cọc đang khóa đã được hoàn trả.',
          'success',
          2600
        );
        const roomParam = new URLSearchParams(window.location.search).get('room');
        if (window.location.pathname.includes('live-room') && roomParam && !store.getRoom?.(roomParam)) {
          setTimeout(() => { window.location.replace('index.html'); }, 350);
          return;
        }
        setTimeout(() => { window.location.reload(); }, 450);
      } else {
        isResetting = false;
        btn.disabled = false;
        btn.classList.remove('is-loading');
        if (labelEl) labelEl.textContent = originalLabel;
        showToast(
          'Khôi phục thất bại',
          (res && res.message) || 'Không thể khôi phục dữ liệu demo lúc này. Vui lòng thử lại.',
          'error',
          4000
        );
      }
    } catch (err) {
      isResetting = false;
      btn.disabled = false;
      btn.classList.remove('is-loading');
      if (labelEl) labelEl.textContent = originalLabel;
      showToast(
        'Khôi phục thất bại',
        (err && err.message) || 'Đã xảy ra lỗi trong quá trình khôi phục dữ liệu. Vui lòng thử lại.',
        'error',
        4000
      );
    }
  });
}

window.renderFooter = renderFooter;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderFooter);
} else {
  renderFooter();
}

export { renderFooter };
export default renderFooter;
if (typeof window !== 'undefined') {
  window.renderFooter = renderFooter;
}
