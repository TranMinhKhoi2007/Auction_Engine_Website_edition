import {normalizeSearch, matchesRoomSearch} from '../core/room-search.js';
import { submitPinWithValidation, bindPinErrorReset } from '../core/room-pin.js';
import { performLogout } from '../core/auth-navigation.js';
import { createBrandLogoSvg } from './brand-logo.js';
/**
 * AUCTION ENGINE - HEADER COMPONENT (v5.0)
 */

/**
 * AURELIA FINE AUCTIONS - HEADER COMPONENT (v5.0)
 * 2-Tier Swiss Editorial Header + Fully Responsive Mobile Drawer
 * 6 Main Navigation Links:
 * 1. Trang Chủ (index.html)
 * 2. Khám Phá & Bộ Lọc (auctions.html)
 * 3. Tạo Phiên Bán (seller-studio.html)
 * 5. Không Gian Cá Nhân (dashboard.html)
 * 6. Quản Trị (Admin) (admin.html)
 * Plus: Notification Bell & Watchlist Heart with live counters.
 */

const seenOutbidNotifByUser = new Map();
let walletPopoverOutsideBound = false;
let drawerKeyHandlerBound = false;
let drawerReturnFocusEl = null;

function isAdminAccount(user) {
  return Boolean(
    user && (user.isAdmin === true || user.role === 'admin' || user.role === 'superadmin')
  );
}

function getDrawerRoleLabel(user) {
  if (!isAdminAccount(user)) return '';
  if (user.role === 'superadmin' || (user.isAdmin === true && user.role === 'admin')) {
    return 'SUPER ADMIN';
  }
  return 'ADMIN';
}

function checkGlobalOutbidToast(store, currentUser, currentPath) {
  if (!store || !currentUser?.uid || typeof store.getNotifications !== 'function') return;
  const uid = String(currentUser.uid);
  const notifs = store.getNotifications() || [];
  let seenIds = seenOutbidNotifByUser.get(uid);
  if (!seenIds) {
    seenIds = new Set(notifs.map(n => n?.id).filter(Boolean));
    seenOutbidNotifByUser.set(uid, seenIds);
    return;
  }
  const freshOutbid = [];
  for (const n of notifs) {
    if (!n?.id || seenIds.has(n.id)) continue;
    seenIds.add(n.id);
    if (!n.read && n.category === 'auction' && n.color === 'red' && !currentPath.includes('live-room.html')) {
      freshOutbid.push(n);
    }
  }
  const latest = freshOutbid[0];
  if (latest && window.showToast) {
    window.showToast(
      latest.title || 'Bị vượt giá',
      latest.message || 'Phiên bạn tham gia vừa có mức giá mới cao hơn.',
      'warning',
      4500,
      'ae-outbid-global-' + latest.id,
      latest.link ? {
        label: 'Vào phòng ngay →',
        onClick: () => window.location.assign(latest.link)
      } : undefined
    );
  }
}

function renderHeader() {
  const headerContainer = document.getElementById('site-header-root');
  if (!headerContainer) return;

  const store = window.AureliaApp || window.AuctionStore || window.dbService;
  const currentUser = store ? store.getCurrentUser() : null;
  const walletAvailable = currentUser ? (Number(currentUser.walletAvailable) || 0) : 0;
  const walletEscrow = currentUser ? (Number(currentUser.walletEscrow) || 0) : 0;
  const paddleId = currentUser ? currentUser.paddleId : '#PD----';
  const userName = currentUser ? currentUser.fullName : 'Khách Thưởng Ngoạn';
  const isAdminRole = isAdminAccount(currentUser);
  const roleBadgeLabel = getDrawerRoleLabel(currentUser);

  const theme = document.documentElement.dataset.theme;
  const unreadNotifCount = (store && typeof store.getUnreadNotifCount === 'function')
    ? store.getUnreadNotifCount()
    : 0;

  const watchlistCount = (store && typeof store.getWatchedRooms === 'function')
    ? store.getWatchedRooms().length
    : ((store && typeof store.getWatchlist === 'function') ? store.getWatchlist().length : 0);

  const currentPath = window.location.pathname.toLowerCase();
  checkGlobalOutbidToast(store, currentUser, currentPath);

  // Skip full innerHTML rebuild if visible header state is unchanged
  const headerRenderSig = [
    theme,
    currentPath,
    currentUser?.uid || 'guest',
    currentUser?.fullName || '',
    currentUser?.paddleId || '',
    currentUser?.avatar || '',
    currentUser?.role || '',
    currentUser?.isAdmin ? '1' : '0',
    currentUser?.tier || '',
    walletAvailable,
    walletEscrow,
    unreadNotifCount,
    watchlistCount
  ].join('|');
  if (headerContainer.dataset.renderSig === headerRenderSig && headerContainer.querySelector('.site-header')) {
    return;
  }
  headerContainer.dataset.renderSig = headerRenderSig;

  const formatMoney = (v) => {
    return (store && typeof store.formatCurrency === 'function')
      ? store.formatCurrency(v)
      : (v ? Number(v).toLocaleString('vi-VN') + ' ₫' : '0 ₫');
  };

  const oldSearch = headerContainer.querySelector("#header-search-input");
  const query = oldSearch?.value;
  const keepFocus = oldSearch && document.activeElement === oldSearch;
  const caret = oldSearch?.selectionStart;

  const oldPin = headerContainer.querySelector("#header-quick-pin");
  const oldPinGroup = headerContainer.querySelector("#header-quick-pin-group");
  const oldPinBtn = headerContainer.querySelector("#btn-header-quick-pin");
  const pinValue = oldPin?.value;
  const keepPinFocus = oldPin && document.activeElement === oldPin;
  const pinCaretStart = oldPin?.selectionStart;
  const pinCaretEnd = oldPin?.selectionEnd;
  const pinInvalid = oldPinGroup?.classList.contains('is-pin-invalid');
  const pinChecking = oldPinBtn?.dataset.checking === '1';

  const oldMobilePin = headerContainer.querySelector("#mobile-quick-pin");
  const oldMobilePinGroup = headerContainer.querySelector("#mobile-quick-pin-group");
  const oldMobilePinErr = headerContainer.querySelector("#mobile-quick-pin-error");
  const mobilePinValue = oldMobilePin?.value;
  const keepMobilePinFocus = oldMobilePin && document.activeElement === oldMobilePin;
  const mobilePinInvalid = oldMobilePinGroup?.classList.contains('is-pin-invalid');
  const mobilePinErrorText = oldMobilePinErr?.textContent || '';
  const wasDrawerOpen = Boolean(headerContainer.querySelector('#mobile-drawer.open'));
  const wasWalletOpen = Boolean(headerContainer.querySelector('#header-wallet-popover.is-open'));
  const isHomeActive = currentPath.endsWith('index.html') || currentPath === '/' || currentPath.endsWith('/') || currentPath === '';
  headerContainer.innerHTML = `
    <!-- =======================================================================
         TẦNG 1: UTILITY BAR (Desktop Only - Cao 38px, Nền mực in #0F172A)
         ======================================================================= -->
    <div class="utility-bar" role="region" aria-label="Thanh tiện ích và thị trường trực tiếp">
      <div class="container container--wide utility-bar__inner">
        
        <!-- Left: Realtime Market State -->
        <div class="utility-bar__left" title="Kết nối trực tiếp với hệ thống đấu giá AUCTIONENGINE">
          <span class="utility-bar__dot" aria-hidden="true"></span>
          <span class="utility-status-text">Sàn đấu giá đang hoạt động</span>
        </div>

        <!-- Right: Quick PIN + Wallet + User Switcher + Theme -->
        <div class="utility-bar__right">
          
          <!-- Quick PIN Input -->
          <div class="utility-bar__pin-group" id="header-quick-pin-group" title="Nhập mã PIN 6 số để vào thẳng phòng đấu giá">
            <svg onclick="window.openPinModal()" title="Bấm để mở danh sách phòng đấu giá & mã PIN" class="utility-pin-lock" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            <input 
              type="text" 
              id="header-quick-pin" 
              class="utility-pin-input"
              maxlength="6" 
              placeholder="Nhập Mã PIN" 
              title="Nhập 6 số PIN để vào thẳng phòng đấu giá (Nhấn Enter)"
              onkeydown="if(event.key==='Enter'){event.preventDefault(); window.submitHeaderPin();}"
            />
            <button 
              type="button" 
              id="btn-header-quick-pin"
              onclick="window.submitHeaderPin()" 
              title="Bấm để vào phòng đấu giá"
              class="utility-pin-btn"
            >
              Vào
            </button>
          </div>

          <span class="utility-sep">|</span>

          ${currentUser ? `
            <!-- Neutral Minimalist Wallet Trigger + Breakdown Popover -->
            <div class="utility-wallet-wrap" id="header-wallet-wrap">
              <button
                type="button"
                id="header-wallet-trigger"
                class="utility-wallet-btn${wasWalletOpen ? ' is-open' : ''}"
                aria-haspopup="true"
                aria-expanded="${wasWalletOpen ? 'true' : 'false'}"
                aria-controls="header-wallet-popover"
                onclick="window.toggleWalletPopover(event)"
                title="Xem chi tiết số dư ví &amp; tiền đang ký quỹ"
              >
                <svg viewBox="0 0 24 24" class="utility-wallet-icon" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
                <strong class="utility-wallet-amount">${formatMoney(walletAvailable)}</strong>
                <svg viewBox="0 0 24 24" class="utility-wallet-caret" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>

              <div
                id="header-wallet-popover"
                class="utility-wallet-popover${wasWalletOpen ? ' is-open' : ''}"
                role="dialog"
                aria-label="Chi tiết số dư ví"
                ${wasWalletOpen ? '' : 'hidden'}
              >
                <dl class="utility-wallet-popover__rows">
                  <div class="utility-wallet-popover__row">
                    <dt>Khả dụng</dt>
                    <dd class="font-mono utility-wallet-popover__val">${formatMoney(walletAvailable)}</dd>
                  </div>
                  <div class="utility-wallet-popover__row">
                    <dt>Đang ký quỹ</dt>
                    <dd class="font-mono utility-wallet-popover__val utility-wallet-popover__val--escrow">${formatMoney(walletEscrow)}</dd>
                  </div>
                </dl>
                <div class="utility-wallet-popover__divider" aria-hidden="true"></div>
                <div class="utility-wallet-popover__actions">
                  <button
                    type="button"
                    class="utility-wallet-popover__btn utility-wallet-popover__btn--primary"
                    onclick="window.closeWalletPopover(); window.openWalletModal();"
                  >
                    <svg class="utility-wallet-popover__plus" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    <span>Nạp tiền</span>
                  </button>
                  <a
                    href="dashboard.html?tab=transaction-history"
                    class="utility-wallet-popover__btn utility-wallet-popover__btn--secondary"
                    onclick="window.closeWalletPopover()"
                  >
                    Lịch sử &rarr;
                  </a>
                </div>
              </div>
            </div>

            <span class="utility-sep">|</span>

            <!-- Current User Profile -->
            <button type="button" class="utility-user-profile-btn" onclick="window.closeWalletPopover(); window.openAuthModal();" title="Hồ sơ tài khoản: ${userName} • Thẻ ${paddleId}">
              <img src="${currentUser.avatar || 'assets/images/user_thang.webp'}" alt="Avatar" class="utility-user-avatar" onerror="this.style.display='none';" />
              <span class="utility-user-name">${userName}</span>
              <span class="utility-user-paddle">(<strong>${paddleId}</strong>)</span>
              ${isAdminRole ? `<span class="utility-user-admin">&bull; ADMIN</span>` : ''}
            </button>

            <span class="utility-sep">|</span>

            <!-- Logout Button -->
            <button type="button" class="utility-logout-btn" onclick="window.logoutUser()" title="Đăng xuất khỏi tài khoản">
              <svg viewBox="0 0 24 24" class="utility-logout-icon"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              <span>Đăng Xuất</span>
            </button>

            <span class="utility-sep">|</span>
          ` : ''}

          <!-- Toggle Theme (Sáng / Tối) -->
          <button type="button" class="utility-bar__link btn-toggle-theme" title="Chuyển giao diện Sáng / Tối">
            ${theme === 'dark' ? `
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
            ` : `
              <svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
            `}
          </button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         TẦNG 2: MAIN NAVIGATION BAR (Cao 70px)
         ======================================================================= -->
    <header class="site-header">
      <div class="container container--wide site-header__inner">
        
        <!-- Left: Brand Logo + Nav Links -->
        <div class="site-header__left">
          <a href="index.html" class="site-header__logo brand-logo" title="Trang chủ AUCTIONENGINE Fine Auctions">
            ${createBrandLogoSvg('aeHdr')}
            <div class="brand-text-wrap">
              <span class="site-header__logo-brand">AUCTION<span class="utility-brand-accent">ENGINE</span></span>
              <span class="site-header__logo-sub">SÀN ĐẤU GIÁ TRỰC TUYẾN</span>
            </div>
          </a>

          <!-- Main Nav Links -->
          <nav class="site-header__nav" aria-label="Điều hướng chính">
            <a href="index.html" class="nav-link ${currentPath.endsWith('index.html') || currentPath === '/' || currentPath.endsWith('/') || currentPath === '' ? 'active' : ''}">
              Trang Chủ
            </a>
            <a href="auctions.html" class="nav-link ${currentPath.includes('auctions') ? 'active' : ''}">
              Khám Phá &amp; Bộ Lọc
            </a>
            ${currentUser ? `
            <a href="dashboard.html" class="nav-link ${currentPath.includes('dashboard') ? 'active' : ''}">
              Không Gian Cá Nhân
            </a>
            ${isAdminRole ? `
            <a href="admin.html" class="nav-link ${currentPath.includes('admin') ? 'active' : ''}">
              Quản Trị (Admin)
            </a>
            ` : ''}
            ` : `
            <a href="guide-about.html" class="nav-link ${currentPath.includes('guide-about') ? 'active' : ''}">
              Quy Chuẩn &amp; Hướng Dẫn
            </a>
            `}
          </nav>
        </div>

        <!-- Right: Action Icons + Search + Create Room + User Button -->
        <div class="site-header__actions">
          
          <!-- Quick Search Bar (Desktop) with Live Suggestions -->
          <div class="site-header__search">
            <form action="auctions.html" method="GET" class="header-search-form" id="header-search-form" autocomplete="off">
              <input 
                type="text" 
                id="header-search-input" aria-label="Tìm phiên đấu giá"
                name="search" 
                autocomplete="off"
                class="form-control header-search-input" 
                placeholder="Tìm đồng hồ, xe, nghệ thuật..." 
              />
              <svg class="header-search-svg" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <!-- Live Suggestions Dropdown Popup -->
              <div id="header-search-dropdown" class="header-search-dropdown"></div>
            </form>
          </div>

          ${currentUser ? `
          <!-- Notification Bell Icon Button -->
          <button 
            type="button" 
            id="notif-bell-btn" 
            class="header-icon-btn" 
            aria-haspopup="dialog"
            aria-expanded="false"
            onclick="window.openNotificationsModal()" 
            title="Thông báo mới (${unreadNotifCount})"
          >
            <svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            <span id="notif-badge" class="header-badge${unreadNotifCount > 0 ? ' is-visible' : ''}">${unreadNotifCount}</span>
          </button>

          <!-- Watchlist Heart Icon Button -->
          <button 
            type="button" 
            id="wishlist-btn" 
            class="header-icon-btn" 
            aria-haspopup="dialog"
            aria-expanded="false"
            onclick="window.openWatchlistModal()" 
            title="Danh sách theo dõi (${watchlistCount})"
          >
            <svg viewBox="0 0 24 24" class="header-wishlist-icon"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            <span id="wishlist-badge" class="header-badge header-badge--red${watchlistCount > 0 ? ' is-visible' : ''}">${watchlistCount}</span>
          </button>

          <!-- Create Room CTA Button (Desktop) -->
          <a href="seller-studio.html" class="btn btn-primary header-cta-btn">
            <svg viewBox="0 0 24 24" class="header-cta-icon"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            <span>Tạo Phiên Mới</span>
          </a>
          ` : `
          <!-- Guest Auth Actions (Clean, High-Contrast, Mobile-Friendly) -->
          <div class="header-guest-actions">
            <button type="button" class="header-guest-register-btn" onclick="window.openAuthModal('register')">
              Đăng ký
            </button>
            <button type="button" class="btn btn-primary header-guest-login-btn" onclick="window.openAuthModal('login')">
              Đăng nhập
            </button>
          </div>
          `}



          <!-- Mobile Hamburger Toggle Button -->
          <button 
            type="button" 
            id="btn-mobile-menu-toggle" 
            class="mobile-menu-toggle-btn" 
            aria-label="Mở menu di động"
            onclick="window.toggleMobileDrawer()"
          >
            <svg viewBox="0 0 24 24"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
          </button>

        </div>
      </div>
    </header>

    <!-- =======================================================================
         NAVIGATION SIDE DRAWER (Redesigned per Dark Luxury Spec)
         ======================================================================= -->
    <div id="mobile-drawer-overlay" class="mobile-drawer-overlay${wasDrawerOpen ? ' open' : ''}" onclick="window.closeMobileDrawer()"></div>
    <aside
      id="mobile-drawer"
      class="mobile-drawer${wasDrawerOpen ? ' open' : ''}"
      role="dialog"
      aria-modal="true"
      aria-label="Điều hướng tài khoản AuctionEngine"
    >
      <!-- A. Brand Header -->
      <div class="mobile-drawer__header">
        <a href="index.html" class="drawer-brand-link" onclick="window.closeMobileDrawer({ restoreFocus: false })">
          <span class="drawer-brand-logo">${createBrandLogoSvg('aeDrw')}</span>
          <span class="drawer-brand-text">
            <span class="drawer-brand-name">AUCTION<span class="drawer-brand-accent">ENGINE</span></span>
            <span class="drawer-brand-sub">SÀN ĐẤU GIÁ TRỰC TUYẾN</span>
          </span>
        </a>
        <button type="button" id="mobile-drawer-close-btn" class="mobile-drawer__close" onclick="window.closeMobileDrawer()" aria-label="Đóng menu điều hướng">
          &times;
        </button>
      </div>

      <!-- Scrollable Middle Body -->
      <div class="mobile-drawer__scroll">
        <!-- B. Compact Account Summary + C. Wallet Quick Summary -->
        <div class="drawer-account-section">
          ${currentUser ? `
            <button type="button" class="drawer-account-card" onclick="window.openProfileFromDrawer()" aria-label="Xem thông tin tài khoản ${userName}">
              <span class="drawer-account__avatar" aria-hidden="true">
                <img src="${currentUser.avatar || 'assets/images/user_thang.webp'}" alt="" class="drawer-account__avatar-img" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                <span class="drawer-account__avatar-fallback">${userName.charAt(0).toUpperCase()}</span>
              </span>
              <span class="drawer-account__info">
                <span class="drawer-account__name">${userName}</span>
                <span class="drawer-account__meta">
                  <span class="font-mono">${paddleId}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>${currentUser.tier || 'VIP Member'}</span>
                </span>
                ${roleBadgeLabel ? `<span class="drawer-account__role-badge">${roleBadgeLabel}</span>` : ''}
              </span>
              <svg class="drawer-account__chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>

            <div class="drawer-wallet-summary">
              <div class="drawer-wallet-summary__left">
                <span class="drawer-wallet-summary__label">Ví khả dụng</span>
                <strong class="drawer-wallet-summary__value font-mono">${formatMoney(walletAvailable)}</strong>
              </div>
              <a href="dashboard.html?tab=wallet" class="drawer-wallet-summary__link" onclick="window.closeMobileDrawer({ restoreFocus: false })">
                Xem ví &rarr;
              </a>
            </div>
          ` : `
            <div class="drawer-guest-box">
              <p class="drawer-guest-box__desc">Đăng nhập hoặc tạo tài khoản để ký quỹ Escrow 15%, theo dõi hiện vật và tham gia đấu giá trực tiếp.</p>
              <div class="drawer-guest-box__actions">
                <button type="button" class="btn btn-primary drawer-guest-box__cta" onclick="window.openProfileFromDrawer('login')">
                  Đăng nhập
                </button>
                <button type="button" class="btn btn-outline drawer-guest-box__cta" onclick="window.openProfileFromDrawer('register')">
                  Đăng ký mới
                </button>
              </div>
            </div>
          `}
        </div>

        <!-- D. Quick Join — Vào phòng đấu giá -->
        <div class="drawer-pin-section">
          <label class="drawer-pin__title" for="mobile-quick-pin">Vào phòng đấu giá</label>
          <p class="drawer-pin__helper">Nhập mã PIN gồm 6 chữ số để tham gia phòng.</p>
          <div id="mobile-quick-pin-group" class="mobile-drawer__pin-group">
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              id="mobile-quick-pin"
              class="drawer-pin__input font-mono"
              maxlength="6"
              placeholder="000000"
              aria-describedby="mobile-quick-pin-error"
              onkeydown="if(event.key==='Enter'){event.preventDefault(); window.submitMobilePin();}"
            />
            <button type="button" id="btn-mobile-quick-pin" class="btn btn-primary drawer-pin__btn" onclick="window.submitMobilePin()">
              Vào phòng
            </button>
          </div>
          <div id="mobile-quick-pin-error" class="drawer-pin__error" role="alert"></div>
        </div>

        <!-- E. Grouped Navigation -->
        <nav class="mobile-drawer__nav" aria-label="Điều hướng chính">
          <div class="drawer-nav-group">
            <div class="drawer-nav-group__label">Khám phá</div>
            <a href="index.html" class="mobile-nav-item ${isHomeActive ? 'active' : ''}" ${isHomeActive ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              <span>Trang chủ</span>
            </a>
            <a href="auctions.html" class="mobile-nav-item ${currentPath.includes('auctions') ? 'active' : ''}" ${currentPath.includes('auctions') ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <span>Khám phá &amp; Bộ lọc</span>
            </a>
            <a href="guide-about.html" class="mobile-nav-item ${currentPath.includes('guide-about') ? 'active' : ''}" ${currentPath.includes('guide-about') ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
              <span>Quy chuẩn đấu giá</span>
            </a>
          </div>

          ${currentUser ? `
          <div class="drawer-nav-group">
            <div class="drawer-nav-group__label">Hoạt động</div>
            <a href="seller-studio.html" class="mobile-nav-item ${currentPath.includes('seller-studio') ? 'active' : ''}" ${currentPath.includes('seller-studio') ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Tạo phiên bán</span>
            </a>
            <a href="dashboard.html" class="mobile-nav-item ${currentPath.includes('dashboard') ? 'active' : ''}" ${currentPath.includes('dashboard') ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
              <span>Không gian cá nhân</span>
            </a>
          </div>
          ` : `
          <div class="drawer-nav-group">
            <div class="drawer-nav-group__label">Ký gửi tài sản</div>
            <a href="seller-studio.html" class="mobile-nav-item">
              <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>Đăng bán tài sản</span>
            </a>
          </div>
          `}

          ${isAdminRole ? `
          <div class="drawer-nav-group">
            <div class="drawer-nav-group__label">Quản trị</div>
            <a href="admin.html" class="mobile-nav-item ${currentPath.includes('admin') ? 'active' : ''}" ${currentPath.includes('admin') ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
              <span>Quản trị (Admin)</span>
            </a>
          </div>
          ` : ''}
        </nav>
      </div>

      <!-- F. Footer Utilities: Theme Switch + Divider + Logout -->
      <div class="mobile-drawer__footer">
        <button type="button" class="drawer-util-btn btn-toggle-theme">
          ${theme === 'dark' ? `
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
            <span>Chuyển sang nền sáng</span>
          ` : `
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
            <span>Chuyển sang nền tối</span>
          `}
        </button>
        ${currentUser ? `
          <div class="drawer-footer-divider" aria-hidden="true"></div>
          <button type="button" class="drawer-logout-btn" onclick="window.closeMobileDrawer({ restoreFocus: false }); window.logoutUser();">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
            <span>Đăng xuất</span>
          </button>
        ` : ''}
      </div>
    </aside>
  `;

  bindHeaderListeners();
  const search = headerContainer.querySelector("#header-search-input");
  if (search && query) search.value = query;
  if (keepFocus && search) { search.focus(); search.setSelectionRange(caret, caret); }

  const pinEl = headerContainer.querySelector("#header-quick-pin");
  const pinGroupEl = headerContainer.querySelector("#header-quick-pin-group");
  const pinBtnEl = headerContainer.querySelector("#btn-header-quick-pin");
  if (pinEl) {
    if (pinValue) pinEl.value = pinValue;
    bindPinErrorReset(pinEl, pinGroupEl);
    if (pinInvalid && pinGroupEl) pinGroupEl.classList.add('is-pin-invalid');
    if (pinChecking && pinBtnEl) {
      pinBtnEl.dataset.checking = '1';
      pinBtnEl.disabled = true;
      pinBtnEl.classList.add('is-checking');
      pinBtnEl.textContent = '...';
    }
    if (keepPinFocus) {
      pinEl.focus();
      try { pinEl.setSelectionRange(pinCaretStart, pinCaretEnd); } catch {}
    }
  }

  const mPinEl = headerContainer.querySelector("#mobile-quick-pin");
  const mPinGroupEl = headerContainer.querySelector("#mobile-quick-pin-group");
  const mPinErrEl = headerContainer.querySelector("#mobile-quick-pin-error");
  if (mPinEl) {
    if (mobilePinValue) mPinEl.value = mobilePinValue;
    bindPinErrorReset(mPinEl, mPinGroupEl);
    mPinEl.addEventListener('input', () => {
      const digitsOnly = String(mPinEl.value || '').replace(/\D/g, '').slice(0, 6);
      if (mPinEl.value !== digitsOnly) mPinEl.value = digitsOnly;
      if (mPinErrEl) mPinErrEl.textContent = '';
    });
    if (mobilePinInvalid && mPinGroupEl) mPinGroupEl.classList.add('is-pin-invalid');
    if (mobilePinErrorText && mPinErrEl) mPinErrEl.textContent = mobilePinErrorText;
    if (keepMobilePinFocus) mPinEl.focus();
  }
}

function bindHeaderListeners() {
  initHeaderSearchAutocomplete();

  // Global outside click & Escape handlers for Wallet Popover (bound once)
  if (!walletPopoverOutsideBound) {
    walletPopoverOutsideBound = true;
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('header-wallet-wrap');
      const popover = document.getElementById('header-wallet-popover');
      if (!popover || popover.hidden) return;
      if (wrap && !wrap.contains(e.target)) {
        window.closeWalletPopover();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const popover = document.getElementById('header-wallet-popover');
        if (popover && !popover.hidden) {
          window.closeWalletPopover();
          document.getElementById('header-wallet-trigger')?.focus();
        }
      }
    });
  }

  // Global keyboard Escape + Focus Trap for Side Drawer (bound once)
  if (!drawerKeyHandlerBound) {
    drawerKeyHandlerBound = true;
    document.addEventListener('keydown', (e) => {
      const drawer = document.getElementById('mobile-drawer');
      if (!drawer || !drawer.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        window.closeMobileDrawer();
        return;
      }
      if (e.key !== 'Tab') return;
      const focusables = [...drawer.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), [tabindex="0"]')]
        .filter((el) => el.getClientRects().length);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!drawer.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
  }

  // Toggle theme for all buttons with .btn-toggle-theme
  document.querySelectorAll('.btn-toggle-theme').forEach(btn => {
    btn.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
      const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
      window.setAuctionTheme(nextTheme);
      renderHeader();
      if (window.showToast) {
        window.showToast(nextTheme === 'dark' ? 'Chế độ Nền Tối' : 'Chế độ Nền Sáng', 'Đã chuyển sang giao diện ' + (nextTheme === 'dark' ? 'nền tối Gallery' : 'nền sáng thanh lịch') + '.', 'info', 1800);
      }
    });
  });
}

// Wallet Breakdown Popover Controls
window.toggleWalletPopover = function(event) {
  if (event) event.stopPropagation();
  const popover = document.getElementById('header-wallet-popover');
  const trigger = document.getElementById('header-wallet-trigger');
  if (!popover || !trigger) return;
  const opening = popover.hidden;
  if (opening) {
    if (typeof window.closeNotificationsPopover === 'function') window.closeNotificationsPopover();
    if (typeof window.closeWatchlistPopover === 'function') window.closeWatchlistPopover();
    popover.hidden = false;
    popover.classList.add('is-open');
    trigger.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  } else {
    window.closeWalletPopover();
  }
};

window.closeWalletPopover = function() {
  const popover = document.getElementById('header-wallet-popover');
  const trigger = document.getElementById('header-wallet-trigger');
  if (popover) {
    popover.classList.remove('is-open');
    popover.hidden = true;
  }
  if (trigger) {
    trigger.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
  }
};

// Mobile Drawer Open / Close Functions (with focus management)
window.toggleMobileDrawer = function() {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('mobile-drawer-overlay');
  if (drawer && overlay) {
    const isOpen = drawer.classList.contains('open');
    if (isOpen) {
      window.closeMobileDrawer();
    } else {
      window.closeWalletPopover();
      drawerReturnFocusEl = document.activeElement;
      drawer.classList.add('open');
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
      const closeBtn = document.getElementById('mobile-drawer-close-btn');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
  }
};

window.closeMobileDrawer = function(opts = {}) {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('mobile-drawer-overlay');
  if (drawer) drawer.classList.remove('open');
  if (overlay) overlay.classList.remove('open');
  document.body.style.overflow = '';
  if (opts.restoreFocus !== false && drawerReturnFocusEl && drawerReturnFocusEl.isConnected) {
    drawerReturnFocusEl.focus({ preventScroll: true });
  }
  drawerReturnFocusEl = null;
};

// Open Profile/Auth Modal cleanly from Drawer (close Drawer first, zero overlapping overlays)
window.openProfileFromDrawer = function(defaultTab) {
  window.closeMobileDrawer({ restoreFocus: false });
  if (typeof window.openAuthModal === 'function') {
    window.openAuthModal(defaultTab);
  }
};

window.submitMobilePin = function() {
  const inputEl = document.getElementById('mobile-quick-pin');
  const groupEl = document.getElementById('mobile-quick-pin-group');
  const btnEl = document.getElementById('btn-mobile-quick-pin');
  const errEl = document.getElementById('mobile-quick-pin-error');
  const rawPin = String(inputEl ? inputEl.value : '').replace(/\D/g, '');
  if (inputEl && inputEl.value !== rawPin) inputEl.value = rawPin;

  if (!rawPin) {
    if (groupEl) groupEl.classList.add('is-pin-invalid');
    if (errEl) errEl.textContent = 'Vui lòng nhập mã PIN gồm 6 chữ số.';
    if (inputEl) {
      inputEl.setAttribute('aria-invalid', 'true');
      inputEl.focus();
    }
    return;
  }
  if (rawPin.length < 6) {
    if (groupEl) groupEl.classList.add('is-pin-invalid');
    if (errEl) errEl.textContent = 'Mã PIN cần đủ 6 chữ số.';
    if (inputEl) {
      inputEl.setAttribute('aria-invalid', 'true');
      inputEl.focus();
    }
    return;
  }

  if (errEl) errEl.textContent = '';
  submitPinWithValidation({
    rawPin,
    inputEl,
    errorTargetEl: groupEl,
    submitBtn: btnEl,
    loadingText: 'Đang kiểm...',
    onBeforeRedirect: () => window.closeMobileDrawer({ restoreFocus: false }),
    onNotFound: (cleanPin) => {
      const activeErr = document.getElementById('mobile-quick-pin-error');
      if (activeErr) activeErr.textContent = `Không tìm thấy phòng có mã PIN #${cleanPin}.`;
    }
  });
};

// Global Quick PIN Submission & Entry Modal Trigger
window.submitHeaderPin = function() {
  const pinInput = document.getElementById('header-quick-pin');
  const groupEl = document.getElementById('header-quick-pin-group');
  const btnEl = document.getElementById('btn-header-quick-pin');
  const rawPin = pinInput ? pinInput.value : '';
  if (!String(rawPin || '').trim()) {
    window.openPinModal();
    return;
  }
  submitPinWithValidation({
    rawPin,
    inputEl: pinInput,
    errorTargetEl: groupEl,
    submitBtn: btnEl,
    loadingText: '...',
  });
};

window.openPinModal = function() {
  if (typeof window.openEnterPinModal === 'function') {
    window.openEnterPinModal();
  } else if (typeof window.openModal === 'function') {
    window.openModal('modal-enter-pin');
  }
};

// openNotificationsModal & openWatchlistModal handled by modals handlers
if (typeof window.openWatchlistModal !== 'function') {
  window.openWatchlistModal = function() {
    window.location.href = 'dashboard.html?tab=watchlist';
  };
}

window.logoutUser = performLogout;

// Re-render header on storage/broadcast changes
window.addEventListener('storage', (e) => {
  if (e.key && (e.key.includes('USER') || e.key.includes('USERS') || e.key.includes('WATCHLIST') || e.key.includes('NOTIF'))) {
    renderHeader();
  }
});

if (window.AureliaApp && typeof window.AureliaApp.on === 'function') {
  window.AureliaApp.on('*', () => {
    renderHeader();
  });
}

window.renderHeader = renderHeader;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderHeader);
} else {
  renderHeader();
}


// =========================================================================
// INTERACTIVE SEARCH AUTOCOMPLETE & LIVE SUGGESTIONS
// =========================================================================
function initHeaderSearchAutocomplete() {
  const input = document.getElementById('header-search-input');
  const dropdown = document.getElementById('header-search-dropdown');
  const form = document.getElementById('header-search-form');
  if (!input || !dropdown) return;

  function escapeHtml(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlightMatch(text, query) {
    if (!query) return escapeHtml(text);
    const escapedText = escapeHtml(text);
    const qNorm = normalizeSearch(query);
    const tNorm = normalizeSearch(text);
    const idx = tNorm.indexOf(qNorm);
    if (idx === -1) return escapedText;
    const before = escapedText.substring(0, idx);
    const match = escapedText.substring(idx, idx + query.length);
    const after = escapedText.substring(idx + query.length);
    return before + '<span class="header-search-highlight">' + match + '</span>' + after;
  }

  function renderSuggestions(query) {
    const rawQuery = (query || '').trim();
    if (!rawQuery) {
      dropdown.style.display = 'none';
      dropdown.innerHTML = '';
      return;
    }

    const normQuery = normalizeSearch(rawQuery);
    const store = window.AureliaApp || window.AuctionStore;
    const rooms = (store && typeof store.getRooms === 'function') ? store.getRooms() : [];

    const matches = rooms.filter(r => matchesRoomSearch(r, normQuery));

    if (matches.length === 0) {
      dropdown.innerHTML = `
        <div class="header-search-dropdown__header">
          <span>Gợi Ý Tìm Kiếm Sàn Đấu Giá</span>
          <span class="header-search-count header-search-count--empty">0 kết quả</span>
        </div>
        <div class="header-search-empty">
          <svg viewBox="0 0 24 24" class="header-search-empty__icon"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <div class="header-search-empty__text">Không tìm thấy phiên đấu giá nào cho "<strong>${escapeHtml(rawQuery)}</strong>".</div>
          <a href="auctions.html" class="header-search-empty__link">Xem tất cả phiên đang mở trên sàn &rarr;</a>
        </div>
      `;
      dropdown.style.display = 'block';
      return;
    }

    const topMatches = matches.slice(0, 5);
    const itemsHtml = topMatches.map(function(r) {
      const priceVal = r.currentPrice || r.startPrice || 0;
      const priceFmt = (store && typeof store.formatCurrency === 'function')
        ? store.formatCurrency(priceVal)
        : priceVal.toLocaleString('vi-VN') + ' ₫';
      const isLive = r.status === 'LIVE';
      const statusLabel = isLive ? 'ĐANG LIVE' : 'CHỜ MỞ';
      const statusClass = isLive ? 'header-search-status--live' : 'header-search-status--waiting';
      const img = r.images?.[0] || r.image || '';
      const targetUrl = 'live-room.html?room=' + encodeURIComponent(r.roomPin || r.roomId);

      return `
        <a href="${targetUrl}" class="header-search-item">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(r.title)}" class="header-search-item__thumb" onerror="this.style.visibility='hidden'" />
          <div class="header-search-item__info">
            <div class="header-search-item__title">${highlightMatch(r.title, rawQuery)}</div>
            <div class="header-search-item__meta">
              <span class="header-search-item__pin">#PIN: <strong>${r.roomPin || '---'}</strong></span>
              <span>&bull;</span>
              <span class="header-search-item__price">${priceFmt}</span>
              <span class="header-search-status ${statusClass}">${statusLabel}</span>
            </div>
          </div>
        </a>
      `;
    }).join('');

    dropdown.innerHTML = `
      <div class="header-search-dropdown__header">
        <span>Gợi Ý Phiên Đấu Giá Phù Hợp</span>
        <span class="header-search-count">${matches.length} kết quả</span>
      </div>
      <div class="header-search-dropdown__list">
        ${itemsHtml}
      </div>
      <div class="header-search-dropdown__footer">
        <a href="auctions.html?search=${encodeURIComponent(rawQuery)}" class="header-search-dropdown__view-all">
          <span>Xem tất cả ${matches.length} kết quả cho "<strong>${escapeHtml(rawQuery)}</strong>"</span>
          <svg viewBox="0 0 24 24" class="header-search-dropdown__arrow"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </a>
      </div>
    `;
    dropdown.style.display = 'block';
  }

  let debounceTimer = null;
  input.addEventListener('input', function() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function() {
      renderSuggestions(input.value);
    }, 120);
  });

  input.addEventListener('focus', function() {
    if (input.value.trim().length > 0) {
      renderSuggestions(input.value);
    }
  });

  form.addEventListener('focusout', event => {
    if (!form.contains(event.relatedTarget)) {
      clearTimeout(debounceTimer);
      dropdown.style.display = 'none';
    }
  });
  form.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      input.focus();
      clearTimeout(debounceTimer);
      dropdown.style.display = 'none';
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !input.value.trim()) return;
    clearTimeout(debounceTimer);
    if (dropdown.style.display !== 'block') renderSuggestions(input.value);
    const links = [...dropdown.querySelectorAll('a')];
    if (!links.length) return;
    event.preventDefault();
    const current = links.indexOf(document.activeElement);
    const index = event.key === 'ArrowDown' ? (current + 1) % links.length :
      (current < 0 ? links.length - 1 : (current + links.length - 1) % links.length);
    links[index].focus();
  });

}


export { renderHeader };
export default renderHeader;
if (typeof window !== 'undefined') {
  window.renderHeader = renderHeader;
}
