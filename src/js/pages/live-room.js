/**
 * AUCTION ENGINE - PAGE ENTRY: LIVE-ROOM
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/live-room.css';

import { AureliaApp } from '../core/state.js';
import { authService } from '../core/auth.js';
import { showToast, showConfirmModal, getLotStatus, maskSecureEmail, generateFallbackSVG } from '../core/utils.js';
import { catalogPhoto } from '../core/catalog-photo.js';
import { findRoomByPin, submitPinWithValidation, bindPinErrorReset } from '../core/room-pin.js';
import { formatCurrency, formatUSD, formatCountdown, formatDate } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
import { ensureMqttLibrary } from '../services/mqtt-client.js';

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
        var currentTarget = 'live-room.html' + (window.location.search || '');
        window.location.replace('welcome.html?redirect=' + encodeURIComponent(currentTarget));
      }
    })();

// =========================================
// Safe immediate image fallback
    window.handleImgError = function(img, title, cat) {
      if (!img) return;
      img.onerror = null;
      var safeTitle = (title || img.alt || 'AUCTION LOT').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      var safeCat = (cat || 'PREMIUM LOT').toUpperCase();
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
        '<rect width="100%" height="100%" fill="#F7F6F2"/>' +
        '<rect x="20" y="20" width="760" height="560" fill="none" stroke="#E2E0D8" stroke-width="2"/>' +
        '<circle cx="400" cy="250" r="100" fill="none" stroke="#0F172A" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.3"/>' +
        '<text x="400" y="420" font-family="Newsreader, serif" font-size="18" font-weight="600" fill="#525866" letter-spacing="3" text-anchor="middle">' + safeCat + '</text>' +
        '<text x="400" y="460" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#111315" text-anchor="middle">' + (safeTitle.length > 40 ? safeTitle.substring(0, 37) + '...' : safeTitle) + '</text>' +
        '<text x="400" y="500" font-family="JetBrains Mono, monospace" font-size="12" fill="#868C98" text-anchor="middle">AUCTIONENGINE FINE AUCTIONS</text>' +
      '</svg>';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    };

// =========================================
(function() {
      // 1. Render Modals & Components
      try { if (typeof window.renderHeader === 'function') window.renderHeader(); } catch (e) { console.error('Header:', e); }
      try { if (typeof window.renderFooter === 'function') window.renderFooter(); } catch (e) { console.error('Footer:', e); }
      try { if (typeof window.renderModals === 'function') window.renderModals(); } catch (e) { console.error('Modals:', e); }

      var store = window.AUCTIONENGINEApp || window.AuctionStore;
      if (!store) {
        console.error('AuctionStore is missing!');
        return;
      }

      var STORAGE_KEYS = window.STORAGE_KEYS || (store && store.STORAGE_KEYS) || {
        ROOMS: 'AURELIA_ROOMS_V4',
        USERS: 'AURELIA_USERS_V4',
        CURRENT_USER: 'AURELIA_CURRENT_USER_V4',
        DEPOSITS: 'AURELIA_DEPOSITS_V4',
        BIDS: 'AURELIA_BIDS_V4'
      };

      function checkIsHost(room, user) {
        if (!room || !user) return false;
        return Boolean(user.uid && room.sellerId && String(user.uid) === String(room.sellerId));
      }

      var urlParams = new URLSearchParams(window.location.search);
      var roomParam = urlParams.get('room') || urlParams.get('id') || '839201';
      var currentRoom = store.getRoom(roomParam) || findRoomByPin(roomParam, store);
      var roomPin = String(currentRoom?.roomPin || roomParam).trim().replace(/^#/, '');
      var syncOverlay = document.getElementById('room-syncing-overlay');
      var syncTimer;
      var syncStatus = document.getElementById('room-peer-status');

      function showPeerStatus(connected) {
        if (!syncStatus) return;
        syncStatus.textContent = connected ? 'Đã kết nối' : 'Mất kết nối · Đang kết nối lại';
        syncStatus.classList.toggle('is-connected', connected);
      }

      function hideRoomSyncOverlay() {
        clearTimeout(syncTimer);
        if (!syncOverlay) return;
        syncOverlay.style.display = 'none';
        syncOverlay.classList.remove('is-not-found');
      }

      function showRoomNotFoundState() {
        clearTimeout(syncTimer);
        if (clockInterval) {
          clearInterval(clockInterval);
          clockInterval = null;
        }
        if (!syncOverlay) return;
        syncOverlay.style.display = 'flex';
        syncOverlay.classList.add('is-not-found');
        var spinner = document.getElementById('sync-spinner');
        var nfIcon = document.getElementById('sync-notfound-icon');
        var titleEl = document.getElementById('sync-overlay-title');
        var descEl = document.getElementById('sync-overlay-desc');
        var actionsEl = document.getElementById('sync-overlay-actions');
        var badgeEl = document.getElementById('sync-notfound-pin-badge');
        if (spinner) spinner.style.display = 'none';
        if (nfIcon) nfIcon.style.display = 'inline-flex';
        if (titleEl) titleEl.textContent = 'Không tìm thấy phòng đấu giá';
        if (descEl) descEl.textContent = 'Mã phòng không chính xác hoặc phiên đấu giá này đã bị hủy.';
        if (badgeEl) {
          badgeEl.style.display = roomPin ? 'inline-block' : 'none';
          badgeEl.textContent = roomPin ? ('Mã phòng #' + roomPin) : '';
        }
        if (actionsEl) actionsEl.style.display = 'flex';
      }

      var nfForm = document.getElementById('notfound-pin-form');
      var nfInput = document.getElementById('notfound-pin-input');
      var nfBtn = document.getElementById('btn-notfound-pin-submit');
      bindPinErrorReset(nfInput);
      if (nfForm) {
        nfForm.addEventListener('submit', function(e) {
          e.preventDefault();
          submitPinWithValidation({
            rawPin: nfInput ? nfInput.value : '',
            inputEl: nfInput,
            submitBtn: nfBtn,
            loadingText: 'Đang kiểm tra...',
          });
        });
      }

      if (!currentRoom && syncOverlay) {
        var loadedRooms = store.getRooms ? store.getRooms() : [];
        if (loadedRooms.length > 0) {
          showRoomNotFoundState();
        } else {
          syncOverlay.style.display = 'flex';
          syncTimer = setTimeout(showRoomNotFoundState, 3500);
        }
      }

      window.addEventListener('auction-connection', event => showPeerStatus(event.detail));
      showPeerStatus(true);
      window.roomId = currentRoom?.roomId;
      var clockInterval = null;
      var soundSystem = null;
      try {
        if (typeof WebAudioSoundSystem === 'function') {
          soundSystem = new WebAudioSoundSystem();
        }
      } catch (e) {}

      // Tab switcher function
      window.switchRoomTab = function(tabName) {
        var btnBids = document.getElementById('tab-btn-bids');
        var btnDeps = document.getElementById('tab-btn-deposits');
        var cntBids = document.getElementById('tab-content-bids');
        var cntDeps = document.getElementById('tab-content-deposits');

        if (tabName === 'bids') {
          if (btnBids) btnBids.classList.add('active');
          if (btnDeps) btnDeps.classList.remove('active');
          if (cntBids) cntBids.classList.add('active');
          if (cntDeps) cntDeps.classList.remove('active');
        } else {
          if (btnBids) btnBids.classList.remove('active');
          if (btnDeps) btnDeps.classList.add('active');
          if (cntBids) cntBids.classList.remove('active');
          if (cntDeps) cntDeps.classList.add('active');
        }
      };

      // 4. Interactive Lightbox Zoom Controller
      var lightboxCurrentIndex = 0;
      let displayedGallery = [];
      var lightboxZoom = 1.0;

      function getRoomImages() {
        if (currentRoom.images && currentRoom.images.length > 0) {
          return currentRoom.images.map(catalogPhoto);
        }
        return [generateFallbackSVG(currentRoom.title, currentRoom.categoryName)];
      }

      window.openLightbox = function(idx) {
        var imgs = getRoomImages();
        lightboxCurrentIndex = typeof idx === 'number' ? idx : lightboxCurrentIndex;
        lightboxZoom = 1.0;

        var box = document.getElementById('media-lightbox');
        var imgEl = document.getElementById('lightbox-img');
        var titleEl = document.getElementById('lightbox-title');
        var counterEl = document.getElementById('lightbox-counter');
        var zoomEl = document.getElementById('lightbox-zoom-level');

        if (titleEl) titleEl.textContent = currentRoom.title;
        if (imgEl) {
          imgEl.src = imgs[lightboxCurrentIndex];
          imgEl.style.transform = 'scale(1)';
        }
        if (counterEl) counterEl.textContent = (lightboxCurrentIndex + 1) + ' / ' + imgs.length;
        if (zoomEl) zoomEl.textContent = '100%';

        if (box) {
          box.classList.add('active');
          box.setAttribute('aria-hidden', 'false');
          document.body.style.overflow = 'hidden';
        }
      };

      window.closeLightbox = function() {
        var box = document.getElementById('media-lightbox');
        if (box) {
          box.classList.remove('active');
          box.setAttribute('aria-hidden', 'true');
          document.body.style.overflow = '';
        }
      };

      window.zoomLightbox = function(delta) {
        lightboxZoom = Math.min(3.0, Math.max(0.5, lightboxZoom + delta));
        var imgEl = document.getElementById('lightbox-img');
        var zoomEl = document.getElementById('lightbox-zoom-level');
        if (imgEl) imgEl.style.transform = 'scale(' + lightboxZoom + ')';
        if (zoomEl) zoomEl.textContent = Math.round(lightboxZoom * 100) + '%';
      };

      window.resetLightboxZoom = function() {
        lightboxZoom = 1.0;
        var imgEl = document.getElementById('lightbox-img');
        var zoomEl = document.getElementById('lightbox-zoom-level');
        if (imgEl) imgEl.style.transform = 'scale(1)';
        if (zoomEl) zoomEl.textContent = '100%';
      };

      window.navLightbox = function(step) {
        var imgs = getRoomImages();
        lightboxCurrentIndex = (lightboxCurrentIndex + step + imgs.length) % imgs.length;
        lightboxZoom = 1.0;

        var imgEl = document.getElementById('lightbox-img');
        var counterEl = document.getElementById('lightbox-counter');
        var zoomEl = document.getElementById('lightbox-zoom-level');

        if (imgEl) {
          imgEl.src = imgs[lightboxCurrentIndex];
          imgEl.style.transform = 'scale(1)';
        }
        if (counterEl) counterEl.textContent = (lightboxCurrentIndex + 1) + ' / ' + imgs.length;
        if (zoomEl) zoomEl.textContent = '100%';

        // Also sync main room image and active thumbnail
        var mainImg = document.getElementById('room-main-image');
        if (mainImg) mainImg.src = imgs[lightboxCurrentIndex];
        document.querySelectorAll('.media-thumb-item').forEach(function(el, i) {
          if (i === lightboxCurrentIndex) el.classList.add('active');
          else el.classList.remove('active');
        });
      };

      // Keyboard navigation for Lightbox
      document.addEventListener('keydown', function(e) {
        var box = document.getElementById('media-lightbox');
        if (!box || !box.classList.contains('active')) return;
        if (e.key === 'Escape') window.closeLightbox();
        else if (e.key === 'ArrowLeft') window.navLightbox(-1);
        else if (e.key === 'ArrowRight') window.navLightbox(1);
        else if (e.key === '+' || e.key === '=') window.zoomLightbox(0.25);
        else if (e.key === '-' || e.key === '_') window.zoomLightbox(-0.25);
      });

      // Admin Delete This Room Handler
      window.adminDeleteThisRoom = async function() {
        if (!currentRoom) return;
        var title = currentRoom.title || currentRoom.roomId;
        const ok = await showConfirmModal({
          title: 'Xóa vĩnh viễn phiên đấu giá',
          message: 'Bạn có chắc chắn muốn xóa vĩnh viễn phiên đấu giá "' + title + '" khỏi hệ thống không? Hành động này không thể hoàn tác.',
          confirmText: 'Xóa vĩnh viễn',
          cancelText: 'Hủy bỏ',
          variant: 'danger'
        });
        if (!ok) return;
        if (store.deleteRoom(currentRoom.roomId || currentRoom.roomPin)) {
          showToast('Đã xóa phiên', 'Đã xóa thành công phiên đấu giá "' + title + '" khỏi hệ thống.', 'success');
          setTimeout(() => { window.location.href = 'index.html'; }, 350);
        }
      };

      // 5. Render Room Data & State
      var lastKnownLeaderUid = (currentRoom && currentRoom.leaderUid) || '';
      function renderRoom() {
        var room = store.getRoom(window.roomId || roomParam) || findRoomByPin(roomParam, store);
        if (!room) {
          var loadedRooms = store.getRooms ? store.getRooms() : [];
          if (currentRoom || loadedRooms.length > 0) {
            showRoomNotFoundState();
          }
          return;
        }
        window.roomId = room.roomId;
        hideRoomSyncOverlay();
        currentRoom = room;
        lastKnownLeaderUid = room.leaderUid || '';

        var currentUser = store.getCurrentUser();
        var isAdmin = currentUser && (currentUser.isAdmin === true || currentUser.role === 'admin');
        var delBtn = document.getElementById('admin-delete-room-btn');
        if (delBtn) delBtn.style.display = isAdmin ? 'inline-flex' : 'none';

        var bids = store.getBids(room.roomId);
        var deposits = store.getDeposits().filter(function(d) {
          return d.roomId === room.roomId ||
                 d.roomId === room.roomPin ||
                 d.roomId === ('room-' + room.roomPin) ||
                 String(d.roomId).replace('room-', '') === String(room.roomPin);
        });

        // Breadcrumbs & Basic Info
        var crumbEl = document.getElementById('room-pin-crumb');
        if (crumbEl) crumbEl.textContent = 'LOT #' + room.roomPin;

        var idTag = document.getElementById('room-id-tag');
        if (idTag) idTag.textContent = '#' + (room.id || room.roomPin);

        var catBadge = document.getElementById('room-cat-badge');
        if (catBadge) catBadge.textContent = room.categoryName || 'TÀI SẢN CAO CẤP';

        var titleEl = document.getElementById('room-lot-title');
        if (titleEl) titleEl.textContent = room.title;

        var descEl = document.getElementById('room-lot-desc');
        if (descEl) descEl.textContent = room.shortDesc || room.fullDesc || 'Chứng nhận thẩm định chính hãng, lưu trữ theo quy chuẩn sàn đấu giá quốc tế.';

        // Status badges
        var effStatus = (typeof getLotStatus === 'function')
          ? getLotStatus(room)
          : ((room.status === 'PENDING_APPROVAL' || !room.status) ? 'WAITING' : room.status);
        var topStatus = document.getElementById('room-top-status-badge');
        var podiumStatus = document.getElementById('podium-status-badge');
        var statusClass = 'badge--waiting';
        var statusLabel = 'CHỜ KHAI MẠC';

        if (effStatus === 'LIVE') {
          statusClass = 'badge--live';
          statusLabel = 'ĐANG DIỄN RA';
        } else if (effStatus === 'ENDED') {
          statusClass = 'badge--ended';
          statusLabel = 'ĐÃ KẾT THÚC';
        }

        if (topStatus) {
          topStatus.className = 'badge ' + statusClass;
          topStatus.textContent = statusLabel;
        }
        if (podiumStatus) {
          podiumStatus.className = 'badge ' + statusClass;
          podiumStatus.textContent = statusLabel;
        }

        // Room PIN on podium
        var pinEl = document.getElementById('podium-room-pin-display');
        if (pinEl) pinEl.textContent = '#PIN: ' + room.roomPin;

        // Media Gallery & Thumbnails (At least 3 photos)
        var galleryImages = getRoomImages();
        var mainImg = document.getElementById('room-main-image');
        const thumbs = document.getElementById('room-gallery-thumbs');
        if (mainImg && thumbs && (galleryImages.length !== displayedGallery.length ||
            galleryImages.some((url, i) => url !== displayedGallery[i]))) {
          displayedGallery = [...galleryImages];
          lightboxCurrentIndex = 0;
          mainImg.src = galleryImages[0];
          thumbs.replaceChildren();
          thumbs.style.display = galleryImages.length > 1 ? '' : 'none';
          galleryImages.forEach((url, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'media-thumb-item';
            button.classList.toggle('active', index === 0);
            button.setAttribute('aria-label', 'Xem ảnh ' + (index + 1));
            const image = new Image();
            image.src = url;
            image.alt = '';
            button.append(image);
            button.onclick = () => {
              lightboxCurrentIndex = index;
              mainImg.src = url;
              [...thumbs.children].forEach((item, i) => item.classList.toggle('active', i === index));
            };
            thumbs.append(button);
          });
        }

        // Specifications
        var specsTbody = document.querySelector('#room-specs-table tbody');
        if (specsTbody) {
          var specs = room.specs || {};
          var rows = Object.keys(specs).map(function(key) {
            return '<tr><th>' + key + '</th><td>' + specs[key] + '</td></tr>';
          }).join('');
          specsTbody.innerHTML = rows || '<tr><td colspan="2" class="text-muted">Đang cập nhật tài liệu kỹ thuật...</td></tr>';
        }

        // Provenance & Appraisal
        var appraisal = room.appraisal || {};
        var inspEl = document.getElementById('appraisal-inspector');
        if (inspEl) inspEl.textContent = appraisal.inspector || 'Chưa cung cấp';
        var scoreEl = document.getElementById('appraisal-score');
        if (scoreEl) scoreEl.textContent = appraisal.score || 'Chưa cung cấp';
        var certEl = document.getElementById('appraisal-certno');
        if (certEl) certEl.textContent = appraisal.certNo || 'Chưa cung cấp';
        var provEl = document.getElementById('appraisal-provenance');
        if (provEl) provEl.textContent = appraisal.provenance || 'Chưa cung cấp';

        // 2-Box Metric: Price
        var priceValEl = document.getElementById('podium-current-price');
        var priceLabelEl = document.getElementById('label-price-box');
        var leaderBoxEl = document.getElementById('podium-leader-box');

        var displayPrice = room.currentPrice || room.startPrice;
        if (priceValEl) priceValEl.textContent = store.formatCurrency(displayPrice);

        if (effStatus === 'WAITING') {
          if (priceLabelEl) priceLabelEl.querySelector('span').textContent = 'Giá khởi điểm';
          if (leaderBoxEl) leaderBoxEl.innerHTML = 'Chưa có lượt trả giá nào';
        } else if (effStatus === 'LIVE') {
          if (priceLabelEl) priceLabelEl.querySelector('span').textContent = 'Giá hiện tại';
          if (leaderBoxEl) {
            if (room.leaderName) {
              leaderBoxEl.innerHTML = 'Đang dẫn đầu: <strong>' + room.leaderName + '</strong> (' + (room.leaderPaddleId || '---') + ')';
            } else {
              leaderBoxEl.innerHTML = 'Chưa có lượt trả giá nào';
            }
          }
        } else if (effStatus === 'ENDED') {
          if (priceLabelEl) priceLabelEl.querySelector('span').textContent = 'Giá chốt phiên';
          if (leaderBoxEl) {
            if (room.leaderUid && room.leaderName) {
              leaderBoxEl.innerHTML = 'Trúng thầu: <strong>' + room.leaderName + '</strong> (' + room.leaderPaddleId + ')';
            } else {
              leaderBoxEl.innerHTML = 'Đóng phiên không có giao dịch';
            }
          }
        }

        // Financial strip
        var startPrEl = document.getElementById('podium-start-price');
        if (startPrEl) startPrEl.textContent = store.formatCurrency(room.startPrice);
        var stepPrEl = document.getElementById('podium-step-price');
        if (stepPrEl) stepPrEl.textContent = '+' + store.formatCurrency(room.stepPrice);
        var depPrEl = document.getElementById('podium-deposit-price');
        if (depPrEl) depPrEl.textContent = store.formatCurrency(room.depositAmount);

        // Render Action Deck according to Status
        renderActionDeck(room, currentUser, bids, deposits);

        // Render Tabs Content
        renderBidsTab(bids);
        renderDepositsTab(deposits);
      }
      window.renderRoom = renderRoom;

      // Render Adaptive Action Deck
      function renderActionDeck(room, currentUser, bids, deposits) {
        var panelWaiting = document.getElementById('deck-panel-waiting');
        var panelLive = document.getElementById('deck-panel-live');
        var panelEnded = document.getElementById('deck-panel-ended');

        panelWaiting.style.display = 'none';
        panelLive.style.display = 'none';
        panelEnded.style.display = 'none';

        var effStatus = (typeof getLotStatus === 'function')
          ? getLotStatus(room)
          : ((room.status === 'PENDING_APPROVAL' || !room.status) ? 'WAITING' : room.status);
        var isHost = checkIsHost(room, currentUser);
        var hasDeposited = currentUser && deposits.some(function(d) { return d.uid === currentUser.uid && d.status === 'LOCKED'; });

        if (effStatus === 'WAITING') {
          panelWaiting.style.display = 'block';
          var hostWaitingActions = document.getElementById('waiting-host-actions');
          var bidderWaitingActions = document.getElementById('waiting-bidder-actions');
          var waitingDesc = document.getElementById('deck-waiting-desc');

          if (isHost) {
            hostWaitingActions.style.display = 'block';
            bidderWaitingActions.style.display = 'none';
            waitingDesc.textContent = 'Bạn là Chủ phòng đấu giá. Nhấp nút bên dưới để mở sàn và bắt đầu đếm ngược thời gian.';
            var durEl = document.getElementById('waiting-host-duration');
            if (durEl) {
              var tSec = room.durationSeconds || Math.round((Number(room.durationMinutes) || 15) * 60);
              var dh = Math.floor(tSec / 3600);
              var dm = Math.floor((tSec % 3600) / 60);
              var ds = tSec % 60;
              var dText = (dh > 0 ? dh + ' giờ ' : '') + (dm > 0 ? dm + ' phút ' : '') + (ds > 0 ? ds + ' giây' : '');
              durEl.textContent = dText.trim() || '15 phút';
            }
          } else {
            hostWaitingActions.style.display = 'none';
            bidderWaitingActions.style.display = 'block';
            waitingDesc.textContent = 'Phiên đấu giá đang chờ Chủ phòng phát lệnh mở sàn. Quý khách có thể nộp tiền ký quỹ 15% trước để nhận thẻ đấu giá.';
            
            var notDepWrap = document.getElementById('waiting-bidder-not-deposited');
            var hasDepWrap = document.getElementById('waiting-bidder-has-deposited');
            if (hasDeposited) {
              notDepWrap.style.display = 'none';
              hasDepWrap.style.display = 'block';
              var pEl = document.getElementById('waiting-user-paddle');
              if (pEl) pEl.textContent = currentUser.paddleId;
            } else {
              notDepWrap.style.display = 'block';
              hasDepWrap.style.display = 'none';
            }
          }

        } else if (effStatus === 'LIVE') {
          panelLive.style.display = 'block';
          var liveHostControls = document.getElementById('live-host-controls');
          var liveGuestAuth = document.getElementById('live-guest-auth');
          var liveNeedDeposit = document.getElementById('live-need-deposit');
          var liveReadyBidding = document.getElementById('live-ready-bidding');

          liveHostControls.style.display = 'none';
          liveGuestAuth.style.display = 'none';
          liveNeedDeposit.style.display = 'none';
          liveReadyBidding.style.display = 'none';

          if (isHost) {
            liveHostControls.style.display = 'block';
            var settleBtn = document.getElementById('btn-host-settle-early');
            var settleNote = document.getElementById('host-settle-note');
            var hasBids = bids && bids.length > 0;
            if (settleBtn) {
              if (hasBids) {
                settleBtn.disabled = false;
                settleBtn.style.opacity = '1';
                settleBtn.style.cursor = 'pointer';
                if (settleNote) settleNote.textContent = 'Có thể chốt phiên ngay lập tức với mức giá ' + store.formatCurrency(room.currentPrice);
              } else {
                settleBtn.disabled = true;
                settleBtn.style.opacity = '0.5';
                settleBtn.style.cursor = 'not-allowed';
                if (settleNote) settleNote.textContent = 'Cần có ít nhất 1 lượt trả giá hợp lệ để chốt phiên sớm.';
              }
            }
          } else if (!currentUser) {
            liveGuestAuth.style.display = 'block';
          } else if (!hasDeposited) {
            liveNeedDeposit.style.display = 'block';
            var depValEl = document.getElementById('deck-deposit-needed-display');
            if (depValEl) depValEl.textContent = store.formatCurrency(room.depositAmount);
          } else {
            liveReadyBidding.style.display = 'block';
            var paddleEl = document.getElementById('bidding-user-paddle');
            if (paddleEl) paddleEl.textContent = currentUser.paddleId;

            // Compute 3 quick steps values
            var currP = Number(room.currentPrice || room.startPrice);
            var stepP = Number(room.stepPrice || 1000000);

            var s1 = currP + stepP;
            var s2 = currP + stepP * 2;
            var s5 = currP + stepP * 5;

            var b1v = document.getElementById('btn-step-1x-val');
            var b2v = document.getElementById('btn-step-2x-val');
            var b5v = document.getElementById('btn-step-5x-val');
            if (b1v) b1v.textContent = store.formatCurrency(s1);
            if (b2v) b2v.textContent = store.formatCurrency(s2);
            if (b5v) b5v.textContent = store.formatCurrency(s5);

            var customInp = document.getElementById('custom-bid-input');
            if (customInp && (!customInp.value || (document.activeElement !== customInp && Number(customInp.value) < s1))) {
              customInp.value = s1;
            }

            var isLeader = currentUser && (currentUser.uid === room.leaderUid);
            var leaderWarningEl = document.getElementById('bidding-leader-warning');
            document.getElementById('bid-entry').hidden = Boolean(isLeader);
            if (leaderWarningEl) {
              leaderWarningEl.style.display = isLeader ? 'block' : 'none';
              leaderWarningEl.textContent = isLeader ? 'Bạn đang dẫn đầu. Bạn có thể trả giá tiếp khi có người vượt giá.' : '';
            }
          }

        } else if (effStatus === 'ENDED') {
          panelEnded.style.display = 'block';
          var endedDesc = document.getElementById('deck-ended-desc');
          if (room.leaderUid && room.leaderName) {
            endedDesc.innerHTML = 'Vật phẩm đã được chốt quyền sở hữu cho nhà sưu tầm: <br><strong>' + room.leaderName + '</strong> (' + room.leaderPaddleId + ') với mức giá <strong>' + store.formatCurrency(room.currentPrice) + '</strong>.';
          } else {
            endedDesc.textContent = 'Phiên đấu giá đã đóng (Không có người mua). Toàn bộ tiền cọc ký quỹ (15%) đã được hoàn trả 100% về ví của người tham gia.';
          }
        }
      }

      // Render Bids Table Tab
      function renderBidsTab(bids) {
        var countEl = document.getElementById('tab-bids-count');
        if (countEl) countEl.textContent = bids ? bids.length : 0;

        var tbody = document.getElementById('bids-table-body');
        if (!tbody) return;

        if (!bids || bids.length === 0) {
          tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 20px; color: var(--text-muted);">Chưa có lượt trả giá nào. Hãy là người đầu tiên đặt giá khởi điểm!</td></tr>';
          return;
        }

        tbody.innerHTML = bids.map(function(b, idx) {
          var timeStr = b.timestamp ? new Date(b.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Vừa xong';
          var isLeader = idx === 0;
          return '<tr>' +
            '<td class="font-mono text-muted" style="font-size: 0.72rem;">' + timeStr + '</td>' +
            '<td><strong>' + (b.bidderName || 'Nhà Sưu Tầm') + '</strong> <span class="font-mono text-muted">(' + (b.paddleId || '---') + ')</span></td>' +
            '<td style="text-align: right; font-weight: 700; font-family: var(--font-mono); color: ' + (isLeader ? 'var(--accent-bid)' : 'var(--text-primary)') + ';">' + store.formatCurrency(b.amount) + '</td>' +
          '</tr>';
        }).join('');
      }

      // Render Deposits Table Tab
      function renderDepositsTab(deposits) {
        var countEl = document.getElementById('tab-deposits-count');
        if (countEl) countEl.textContent = deposits ? deposits.length : 0;

        var tbody = document.getElementById('deposits-table-body');
        if (!tbody) return;

        if (!deposits || deposits.length === 0) {
          tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px; color: var(--text-muted);">Chưa có người ký quỹ cho phiên này.</td></tr>';
          return;
        }

        tbody.innerHTML = deposits.map(function(d) {
          var statusText = 'Đang ký quỹ';
          var statusColor = 'var(--accent-bid)';
          if (d.status === 'REFUNDED') {
            statusText = 'Đã hoàn trả 100%';
            statusColor = 'var(--text-muted)';
          } else if (d.status === 'APPLIED_TO_WIN') {
            statusText = 'Khấu trừ trúng thầu';
            statusColor = 'var(--accent-primary)';
          }
          return '<tr>' +
            '<td class="font-mono" style="font-weight: 600;">' + (d.paddleId || '---') + '</td>' +
            '<td>' + (d.fullName || d.userName || 'Nhà Sưu Tầm') + '</td>' +
            '<td style="text-align: right; font-family: var(--font-mono);">' + store.formatCurrency(d.amount) + '</td>' +
            '<td style="text-align: right; font-size: 0.72rem; font-weight: 600; color: ' + statusColor + ';">' + statusText + '</td>' +
          '</tr>';
        }).join('');
      }

      // 6. Countdown Loop
      function startCountdown() {
        if (clockInterval) clearInterval(clockInterval);

        function tick() {
          var room = store.getRoom(window.roomId);
          if (!room) return;

          var clockEl = document.getElementById('podium-countdown-clock');
          var titleEl = document.getElementById('podium-timer-title');
          var subEl = document.getElementById('podium-timer-sub');
          var bannerEl = document.getElementById('anti-sniping-banner');
          var tickStatus = (typeof getLotStatus === 'function')
            ? getLotStatus(room)
            : ((room.status === 'PENDING_APPROVAL' || !room.status) ? 'WAITING' : room.status);

          if (tickStatus === 'WAITING') {
            var totalSecs = room.durationSeconds || Math.round((Number(room.durationMinutes) || 15) * 60);
            var wh = Math.floor(totalSecs / 3600);
            var wm = Math.floor((totalSecs % 3600) / 60);
            var ws = totalSecs % 60;
            var wStr = (wh > 0 ? (wh < 10 ? '0' + wh : wh) + ':' : '') + (wm < 10 ? '0' + wm : wm) + ':' + (ws < 10 ? '0' + ws : ws);
            if (clockEl) {
              clockEl.textContent = wStr;
              clockEl.className = 'metric-box__val';
            }
            if (titleEl) titleEl.textContent = 'Thời Lượng Phiên';
            if (subEl) subEl.textContent = 'Chờ lệnh mở sàn từ Host';
            if (bannerEl) bannerEl.style.display = 'none';
            return;
          }

          var deadline = Date.parse(room.endTime);
          if (deadline <= Date.now() && !room.settledAt && room.finalPrice == null) {
            if (clockEl) clockEl.textContent = '00:00';
            return;
          }

          if (tickStatus === 'ENDED') {
            if (clockEl) {
              clockEl.textContent = '00:00';
              clockEl.className = 'metric-box__val';
            }
            if (titleEl) titleEl.textContent = 'Trạng Thái';
            if (subEl) subEl.textContent = 'Phiên đã đóng';
            if (bannerEl) bannerEl.style.display = 'none';
            return;
          }

          // When LIVE:
          if (titleEl) titleEl.textContent = 'Thời Gian Còn Lại';
          if (subEl) subEl.textContent = 'Gia hạn khi có lượt trả giá cuối phiên';

          var now = Date.now();
          var end = new Date(room.endTime).getTime();
          var diff = end - now;

          var totalSec = Math.floor(diff / 1000);
          var lh = Math.floor(totalSec / 3600);
          var lm = Math.floor((totalSec % 3600) / 60);
          var ls = totalSec % 60;
          var timeStr = (lh > 0 ? (lh < 10 ? '0' + lh : lh) + ':' : '') + (lm < 10 ? '0' + lm : lm) + ':' + (ls < 10 ? '0' + ls : ls);

          if (clockEl) {
            clockEl.textContent = timeStr;
            if (totalSec <= 30) {
              clockEl.className = 'metric-box__val metric-box__val--danger';
            } else {
              clockEl.className = 'metric-box__val';
            }
          }

          // Anti-Sniping banner toggle
          if (bannerEl) {
            bannerEl.style.display = (totalSec <= 30) ? 'flex' : 'none';
          }

          // Beep on last 5 seconds
          if (totalSec <= 5 && totalSec > 0 && soundSystem) {
            soundSystem.playCountdownBeep(totalSec === 1 ? 1200 : 800);
          }
        }

        tick(); // Execute immediately so no delay or '--:--' visible
        clockInterval = setInterval(tick, 1000);
      }

      // 7. User & Host Actions
      // Start Auction (by Host)
      var btnStart = document.getElementById('btn-start-auction-now');
      if (btnStart) {
        btnStart.addEventListener('click', function() {
          var updated = store.startAuction(window.roomId);
          if (updated) {
            currentRoom = updated;

            if (soundSystem) soundSystem.playGavelStrike(1, 250);
            if (window.showToast) {
              window.showToast('Đã mở sàn đấu giá', 'Phiên đấu giá chính thức bắt đầu đếm ngược thời gian!', 'success');
            }
            renderRoom();
          }
        });
      }

      // Settle Early (by Host)
      var btnSettle = document.getElementById('btn-host-settle-early');
      if (btnSettle) {
        btnSettle.addEventListener('click', async function() {
          var bids = store.getBids(window.roomId);
          if (!bids || bids.length === 0) {
            showToast('Chưa thể chốt phiên', 'Cần có ít nhất 1 lượt trả giá hợp lệ để chốt phiên sớm!', 'warning');
            return;
          }
          const ok = await showConfirmModal({
            title: 'Gõ búa chốt phiên ngay',
            message: 'Xác nhận gõ búa chốt phiên ngay lập tức với mức giá ' + store.formatCurrency(currentRoom.currentPrice) + '?',
            confirmText: 'Gõ búa chốt phiên',
            cancelText: 'Hủy bỏ',
            variant: 'warning'
          });
          if (ok) {
            var settled = store.settleAuction(window.roomId);
            if (settled) {

              if (soundSystem) soundSystem.playGavelStrike(3, 300);
              renderRoom();
              if (window.openAuctionResultModal) {
                window.openAuctionResultModal(settled);
              }
            }
          }
        });
      }

      // View Result Modal
      var btnViewResult = document.getElementById('btn-view-auction-result');
      if (btnViewResult) {
        btnViewResult.addEventListener('click', function() {
          if (window.openAuctionResultModal) {
            window.openAuctionResultModal(currentRoom);
          }
        });
      }

      // Quick Bid Multipliers
      function setBidAmount(amount) {
        var inp = document.getElementById('custom-bid-input');
        if (inp) inp.value = amount;
      }

      var b1 = document.getElementById('btn-step-1x');
      var b2 = document.getElementById('btn-step-2x');
      var b5 = document.getElementById('btn-step-5x');

      if (b1) {
        b1.addEventListener('click', function() {
          var curr = Number(currentRoom.currentPrice || currentRoom.startPrice);
          var st = Number(currentRoom.stepPrice || 1000000);
          setBidAmount(curr + st);
        });
      }
      if (b2) {
        b2.addEventListener('click', function() {
          var curr = Number(currentRoom.currentPrice || currentRoom.startPrice);
          var st = Number(currentRoom.stepPrice || 1000000);
          setBidAmount(curr + st * 2);
        });
      }
      if (b5) {
        b5.addEventListener('click', function() {
          var curr = Number(currentRoom.currentPrice || currentRoom.startPrice);
          var st = Number(currentRoom.stepPrice || 1000000);
          setBidAmount(curr + st * 5);
        });
      }

      // Submit Bid
      var btnBid = document.getElementById('btn-submit-bid');
      if (btnBid) {
        btnBid.addEventListener('click', function() {
          var inp = document.getElementById('custom-bid-input');
          var amount = Number(inp ? inp.value : 0);
          if (!amount || amount <= 0) {
            showToast('Mức giá không hợp lệ', 'Vui lòng nhập mức giá hợp lệ lớn hơn mức giá hiện tại!', 'warning');
            return;
          }

          var res = store.placeBid(window.roomId, amount, 'MANUAL');
          if (res && res.success) {
            if (window.showToast) {
              window.showToast('Đặt giá thành công', 'Đặt giá ' + store.formatCurrency(amount) + ' thành công!', 'success', 3000);
            }
            if (soundSystem) soundSystem.playGavelStrike(1, 200);
            renderRoom();

            // Realtime Relay: Broadcast bid to all connected devices (phones, tablets, other PCs)



          } else {
            var rawMsg = (res && res.message) || '';
            var isInsufficient = Boolean(
              res && (res.isOverLimit || /số dư|tối đa bạn có thể trả|khả năng thanh toán tối đa/i.test(rawMsg))
            );
            var toastMsg = rawMsg || 'Mức giá không hợp lệ hoặc bạn chưa ký quỹ.';
            if (isInsufficient) {
              if (res && typeof res.maxAffordable === 'number') {
                toastMsg = 'Mức tối đa bạn có thể trả hiện tại là ' + store.formatCurrency(res.maxAffordable) + '.';
              } else {
                var amtMatch = rawMsg.match(/(\d[\d.]*\s*₫)/);
                if (amtMatch) {
                  toastMsg = 'Mức tối đa bạn có thể trả hiện tại là ' + amtMatch[1] + '.';
                }
              }
            }
            showToast(
              isInsufficient ? 'Số dư không đủ' : 'Không thể trả giá',
              toastMsg,
              'error',
              4500,
              isInsufficient ? 'ae-bid-insufficient' : undefined,
              isInsufficient ? {
                label: 'Nạp ví ngay →',
                onClick: function() {
                  if (typeof window.openWalletModal === 'function') {
                    window.openWalletModal();
                  } else {
                    window.location.assign('dashboard.html?tab=wallet');
                  }
                }
              } : undefined
            );
          }
        });
      }



      var btnPodiumInvite = document.getElementById('btn-invite-modal');
      if (btnPodiumInvite) {
        btnPodiumInvite.addEventListener('click', function() {
          if (window.openRoomInviteModal) window.openRoomInviteModal(window.roomId);
        });
      }

      // Quick Login Helper for In-Room
      window.quickLoginInRoom = function(userKey) {
        store.quickLogin(userKey);
        renderRoom();
      };

      // 8. SIMULATOR HELPERS: 
      // (a) Mock Deposit (In Waiting & Live)
      // 9. Listen for Realtime Sync Events
      function notifyOutbidToast(rivalName, rivalPaddle, bidAmount) {
        if (!window.showToast) return;
        var name = rivalName || 'Đối thủ';
        var paddle = rivalPaddle ? (' (' + rivalPaddle + ')') : '';
        var bidPriceStr = store.formatCurrency(Number(bidAmount || (currentRoom && currentRoom.currentPrice) || 0));
        window.showToast(
          'Bị vượt giá',
          name + paddle + ' vừa trả ' + bidPriceStr + '.',
          'warning',
          4500,
          'ae-outbid-alert',
          {
            label: 'Trả giá ngay →',
            onClick: function() {
              var inputEl = document.getElementById('custom-bid-input');
              if (inputEl) {
                inputEl.focus();
                inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }
          }
        );
      }

      function notifyDepositToast(lockedAmount, room) {
        if (!window.showToast) return;
        var targetRoom = room || currentRoom;
        var amount = Number(lockedAmount || (targetRoom && targetRoom.depositAmount) || Math.round(((targetRoom && targetRoom.startPrice) || 0) * 0.15));
        var pinLabel = (targetRoom && (targetRoom.roomPin || targetRoom.roomId)) ? (' #' + (targetRoom.roomPin || targetRoom.roomId)) : '';
        window.showToast(
          'Ký quỹ thành công',
          'Đã tạm khóa ' + store.formatCurrency(amount) + ' (15%) cho phiên' + pinLabel + '.',
          'success',
          4000,
          'ae-escrow-deposit'
        );
      }

      store.subscribe(function(event) {
        if (!event) return;
        if (event.type === 'SERVER_SYNC') {
          var prevLeaderUid = (currentRoom && currentRoom.leaderUid) || lastKnownLeaderUid || '';
          var prevPrice = currentRoom ? Number(currentRoom.currentPrice || 0) : 0;
          var wasClosed = !!(currentRoom && currentRoom.settledAt);
          var prevUser = store.getCurrentUser ? store.getCurrentUser() : null;
          var wasDeposited = Boolean(
            prevUser && currentRoom && store.hasUserDeposited && store.hasUserDeposited(currentRoom.roomId, prevUser.uid)
          );

          renderRoom();

          if (!wasClosed && currentRoom && currentRoom.settledAt) {
            window.openAuctionResultModal?.(currentRoom);
          }

          var currUser = store.getCurrentUser ? store.getCurrentUser() : prevUser;
          if (currUser && currentRoom) {
            var isNowDeposited = Boolean(store.hasUserDeposited && store.hasUserDeposited(currentRoom.roomId, currUser.uid));
            if (!wasDeposited && isNowDeposited && Date.now() - (window.__aeLastDepositToastAt || 0) > 2500) {
              notifyDepositToast(currentRoom.depositAmount, currentRoom);
            }

            var nextLeaderUid = currentRoom.leaderUid || '';
            var nextPrice = Number(currentRoom.currentPrice || 0);
            if (
              prevLeaderUid &&
              String(prevLeaderUid) === String(currUser.uid) &&
              nextLeaderUid &&
              String(nextLeaderUid) !== String(currUser.uid) &&
              nextPrice >= prevPrice &&
              !currentRoom.settledAt
            ) {
              notifyOutbidToast(currentRoom.leaderName, currentRoom.leaderPaddleId, nextPrice);
            }
          }
          return;
        }
        if (event.type === 'NEW_BID' || event.type === 'ESCROW_DEPOSITED' || event.type === 'ROOM_UPDATED' || event.type === 'AUCTION_STARTED' || event.type === 'AUCTION_SETTLED' || event.type === 'TIME_FAST_FORWARD') {
          if (event.payload && (event.payload.roomId === window.roomId || (event.payload.room && event.payload.room.roomId === window.roomId))) {
            var currUserLocal = store.getCurrentUser ? store.getCurrentUser() : null;
            var newBid = event.payload.bid;
            var prevLeader = event.payload.prevLeaderUid != null ? event.payload.prevLeaderUid : lastKnownLeaderUid;
            var newLeader = (newBid && (newBid.bidderUid || newBid.uid)) || (event.payload.room && event.payload.room.leaderUid) || '';
            var isUserOutbid = Boolean(
              event.type === 'NEW_BID' &&
              currUserLocal &&
              prevLeader &&
              String(prevLeader) === String(currUserLocal.uid) &&
              newLeader &&
              String(newLeader) !== String(currUserLocal.uid)
            );
            var depositedByCurrentUser = Boolean(
              event.type === 'ESCROW_DEPOSITED' &&
              currUserLocal &&
              event.payload.deposit &&
              String(event.payload.deposit.uid) === String(currUserLocal.uid)
            );

            renderRoom();

            if (isUserOutbid && newBid) {
              notifyOutbidToast(newBid.bidderName, newBid.paddleId, newBid.amount || (currentRoom && currentRoom.currentPrice) || 0);
            }
            if (depositedByCurrentUser && Date.now() - (window.__aeLastDepositToastAt || 0) > 2500) {
              notifyDepositToast(event.payload.deposit.amount, currentRoom);
            }
          }
        }
      });

      // Initial Mount
      renderRoom();
      startCountdown();

      if (urlParams.get('openInvite') === 'true') {
        setTimeout(function() {
          if (window.openRoomInviteModal) window.openRoomInviteModal(window.roomId);
        }, 300);
      }

    })();