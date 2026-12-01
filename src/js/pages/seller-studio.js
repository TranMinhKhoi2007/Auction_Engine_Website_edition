/**
 * AUCTION ENGINE - PAGE ENTRY: SELLER-STUDIO
 */

import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../styles/layout.css';
import '../../styles/components/index.css';
import '../../styles/pages/seller-studio.css';

import { AureliaApp } from '../core/state.js';
import { authService } from '../core/auth.js';
import { showToast, getLotStatus, maskSecureEmail, generateFallbackSVG } from '../core/utils.js';
import { formatCurrency, formatUSD, formatCountdown, formatDate } from '../core/formatters.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { renderModals } from '../components/modals/index.js';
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
        window.location.replace('welcome.html?redirect=seller-studio.html');
      }
    })();

// =========================================
(function() {
      var store = window.AUCTIONENGINEApp || window.AuctionStore;
      if (!store) return;

      var catMap = {
        'watches': 'ĐỒNG HỒ CAO CẤP & CỔ ĐIỂN',
        'hypercars': 'SIÊU XE & MÔ TÔ',
        'tech': 'THIẾT BỊ CÔNG NGHỆ',
        'art': 'TRANH NGHỆ THUẬT & CỔ VẬT',
        'memorabilia': 'KỶ VẬT & THỜI TRANG'
      };

      // 1. Preset Thumbnails Click
      document.querySelectorAll('.preset-img-thumb').forEach(function(thumb) {
        thumb.addEventListener('click', function() {
          document.querySelectorAll('.preset-img-thumb').forEach(function(t) { t.classList.remove('selected'); });
          thumb.classList.add('selected');
          var url = thumb.getAttribute('data-url');
          document.getElementById('f-image-url').value = url;
          document.getElementById('preview-card-img').src = url;
        });
      });

      // 2. Category Buttons Click
      document.querySelectorAll('.cat-select-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          document.querySelectorAll('.cat-select-btn').forEach(function(b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var cat = btn.getAttribute('data-cat');
          document.getElementById('f-category').value = cat;
          document.getElementById('preview-card-category').textContent = catMap[cat] || 'TÀI SẢN CAO CẤP';
        });
      });

      // 3. Duration Presets & Custom Hours/Minutes/Seconds
      function updateCustomDuration() {
        var h = Math.max(0, parseInt(document.getElementById('input-dur-hours').value, 10) || 0);
        var m = Math.max(0, Math.min(59, parseInt(document.getElementById('input-dur-minutes').value, 10) || 0));
        var s = Math.max(0, Math.min(59, parseInt(document.getElementById('input-dur-seconds').value, 10) || 0));
        
        var totalSec = (h * 3600) + (m * 60) + s;
        if (totalSec < 10) totalSec = 10; // minimum safeguard

        document.getElementById('f-selected-seconds').value = totalSec;
        document.getElementById('f-selected-minutes').value = (totalSec / 60);

        var label = 'Tổng: ';
        if (h > 0) label += h + ' giờ ';
        if (m > 0 || (h === 0 && s === 0)) label += m + ' phút ';
        if (s > 0) label += (s < 10 ? '0' + s : s) + ' giây';
        document.getElementById('custom-dur-label').textContent = label.trim();

        var previewTime = (h > 0 ? (h < 10 ? '0' + h : h) + ':' : '') + (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
        var durEl = document.getElementById('preview-card-duration');
        if (durEl) durEl.textContent = previewTime;

        // Sync pill buttons
        document.querySelectorAll('.duration-pill-btn').forEach(function(b) { b.classList.remove('active'); });
        var matched = false;
        document.querySelectorAll('.duration-pill-btn[data-h]').forEach(function(btn) {
          var bh = parseInt(btn.getAttribute('data-h'), 10);
          var bm = parseInt(btn.getAttribute('data-m'), 10);
          var bs = parseInt(btn.getAttribute('data-s'), 10);
          if (bh === h && bm === m && bs === s) {
            btn.classList.add('active');
            matched = true;
          }
        });
        if (!matched) {
          var customBtn = document.getElementById('btn-duration-custom');
          if (customBtn) customBtn.classList.add('active');
        }
      }

      document.querySelectorAll('.duration-pill-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          if (btn.id === 'btn-duration-custom') {
            document.querySelectorAll('.duration-pill-btn').forEach(function(b) { b.classList.remove('active'); });
            btn.classList.add('active');
            document.getElementById('input-dur-minutes').focus();
            return;
          }
          var bh = parseInt(btn.getAttribute('data-h'), 10) || 0;
          var bm = parseInt(btn.getAttribute('data-m'), 10) || 0;
          var bs = parseInt(btn.getAttribute('data-s'), 10) || 0;
          document.getElementById('input-dur-hours').value = bh;
          document.getElementById('input-dur-minutes').value = bm;
          document.getElementById('input-dur-seconds').value = bs;
          updateCustomDuration();
        });
      });

      ['input-dur-hours', 'input-dur-minutes', 'input-dur-seconds'].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) {
          el.addEventListener('input', updateCustomDuration);
          el.addEventListener('change', updateCustomDuration);
        }
      });

      // 4. Live Updates on Input
      function updateCalculations() {
        var startPrice = Number(document.getElementById('f-starting-bid').value) || 0;
        var stepPrice = Number(document.getElementById('f-min-increment').value) || 0;
        var deposit = Math.round(startPrice * 0.15);

        document.getElementById('start-price-words').textContent = store.formatCurrency(startPrice);
        document.getElementById('step-price-words').textContent = '+' + store.formatCurrency(stepPrice) + ' mỗi lần nâng';
        document.getElementById('calc-deposit-display').textContent = store.formatCurrency(deposit);

        document.getElementById('preview-card-price').textContent = store.formatCurrency(startPrice);
        document.getElementById('preview-card-deposit').textContent = store.formatCurrency(deposit);
      }

      const previewImage = document.getElementById('preview-card-img');
      const previewNote = document.getElementById('preview-photo-note');
      previewImage.onload = () => { previewImage.hidden = false; previewNote.hidden = true; };
      previewImage.onerror = () => {
        previewImage.hidden = true;
        previewNote.hidden = false;
        previewNote.textContent = 'Không tải được ảnh. Hãy kiểm tra đường dẫn hoặc tải ảnh từ máy.';
      };

      function updateCardPreview() {
        var title = document.getElementById('f-title').value.trim() || 'Tên vật phẩm đấu giá...';
        var century = document.getElementById('f-century').value.trim() || 'Chưa nhập năm';
        var origin = document.getElementById('f-origin').value.trim() || 'Chưa nhập xuất xứ';
        var url = document.getElementById('f-image-url').value.trim();

        document.getElementById('preview-card-title').textContent = title;
        document.getElementById('preview-tag-century').textContent = century;
        document.getElementById('preview-tag-origin').textContent = origin;
        if (url) {
          if (previewImage.getAttribute('src') !== url) previewImage.src = url;
        } else {
          previewImage.removeAttribute('src');
          previewImage.hidden = true;
          previewNote.hidden = false;
          previewNote.textContent = 'Ảnh vật phẩm sẽ hiển thị tại đây';
        }
      }

      document.getElementById('f-starting-bid').addEventListener('input', updateCalculations);
      document.getElementById('f-min-increment').addEventListener('input', updateCalculations);
      document.getElementById('f-title').addEventListener('input', updateCardPreview);
      document.getElementById('f-century').addEventListener('input', updateCardPreview);
      document.getElementById('f-origin').addEventListener('input', updateCardPreview);
      document.getElementById('f-image-url').addEventListener('input', updateCardPreview);

      var fileInput = document.getElementById('f-file-upload');
      if (fileInput) {
        fileInput.addEventListener('change', function(e) {
          var file = e.target.files && e.target.files[0];
          if (file) {
            var statusEl = document.getElementById('file-upload-status');
            if (statusEl) statusEl.textContent = 'Đang tối ưu hóa hình ảnh...';
            var reader = new FileReader();
            reader.onload = function(evt) {
              var img = new Image();
              img.onload = function() {
                try {
                  var canvas = document.createElement('canvas');
                  var maxDim = 900;
                  var w = img.width;
                  var h = img.height;
                  if (w > maxDim || h > maxDim) {
                    if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
                    else { w = Math.round(w * maxDim / h); h = maxDim; }
                  }
                  canvas.width = w;
                  canvas.height = h;
                  var ctx = canvas.getContext('2d');
                  ctx.drawImage(img, 0, 0, w, h);
                  var compressed = canvas.toDataURL('image/jpeg', 0.84);
                  document.getElementById('f-image-url').value = compressed;
                  document.getElementById('preview-card-img').src = compressed;
                  document.querySelectorAll('.preset-img-thumb').forEach(function(t) { t.classList.remove('selected'); });
                  if (statusEl) statusEl.textContent = 'Đã tải ảnh: ' + file.name + ' (Đã nén tối ưu: ' + Math.round(compressed.length / 1024) + ' KB)';
                } catch(err) {
                  document.getElementById('f-image-url').value = evt.target.result;
                  document.getElementById('preview-card-img').src = evt.target.result;
                  if (statusEl) statusEl.textContent = 'Đã tải ảnh: ' + file.name;
                }
              };
              img.src = evt.target.result;
            };
            reader.readAsDataURL(file);
          }
        });
      }

      // 6. Submit Form -> Create Room in WAITING state -> Show Success Modal
      document.getElementById('seller-consignment-form').addEventListener('submit', function(e) {
        e.preventDefault();

        if (!document.getElementById('f-terms-agree').checked) {
          if (window.showToast) {
            window.showToast('Cam kết điều hành', 'Vui lòng bấm chọn đồng ý với cam kết điều hành phiên đấu giá!', 'warning');
          } else {
            alert('Vui lòng đồng ý với cam kết điều hành phiên đấu giá!');
          }
          return;
        }

        var user = store.getCurrentUser();
        if (!user) {
          if (window.showToast) {
            window.showToast('Yêu cầu tài khoản', 'Vui lòng đăng nhập hoặc tạo tài khoản để xuất bản phiên đấu giá của bạn!', 'info');
          }
          if (window.openAuthModal) {
            window.openAuthModal('login');
          }
          return;
        }

        var title = document.getElementById('f-title').value.trim();
        var shortDesc = document.getElementById('f-short-desc').value.trim();
        var catKey = document.getElementById('f-category').value;
        var century = document.getElementById('f-century').value.trim();
        var origin = document.getElementById('f-origin').value.trim();
        var condition = document.getElementById('f-condition').value.trim();
        var startPrice = Number(document.getElementById('f-starting-bid').value) || 1500000000;
        var stepPrice = Number(document.getElementById('f-min-increment').value) || 50000000;
        var imageUrl = document.getElementById('f-image-url').value.trim();
        var minutes = Number(document.getElementById('f-selected-minutes').value) || 15;
        var totalSeconds = Number(document.getElementById('f-selected-seconds').value) || Math.round(minutes * 60);

        var sellerId = user.uid;
        var sellerName = user.fullName;

        var result = store.createRoom({
          title: title,
          category: catKey,
          categoryName: catMap[catKey] || 'TÀI SẢN CAO CẤP',
          shortDesc: shortDesc,
          startPrice: startPrice,
          stepPrice: stepPrice,
          depositAmount: Math.round(startPrice * 0.15),
          status: 'WAITING',
          durationMinutes: minutes,
          durationSeconds: totalSeconds,
          sellerId: sellerId,
          sellerName: sellerName,
          images: imageUrl ? [imageUrl] : [],
          specs: {
            'Năm sản xuất': century,
            'Xuất xứ': origin,
            'Tình trạng': condition
          }
        });

        if (result && result.success) {
          var roomPin = result.room.roomPin;
          try {
            sessionStorage.setItem('AE_HOST_ROOM_' + roomPin, 'true');
            localStorage.setItem('AE_HOST_ROOM_' + roomPin, 'true');
          } catch(e) {}
          var targetUrl = 'live-room.html?room=' + encodeURIComponent(roomPin);
          var successModal = document.getElementById('modal-create-success');
          document.getElementById('success-room-pin-display').textContent = '#' + roomPin;
          document.getElementById('btn-goto-room-now').href = targetUrl;

          // Copy PIN
          document.getElementById('btn-copy-pin-code').onclick = function() {
            if (navigator.clipboard) {
              navigator.clipboard.writeText(roomPin).then(function() {
                if (window.showToast) {
                  window.showToast('Đã sao chép mã PIN', 'Mã PIN #' + roomPin + ' đã được lưu vào bộ nhớ tạm.', 'success');
                } else {
                  alert('Đã sao chép mã PIN #' + roomPin + ' vào bộ nhớ tạm.');
                }
              });
            } else {
              prompt('Mã PIN của phòng đấu giá:', roomPin);
            }
          };

          // Copy Link: Always prioritize the live Vercel link so it can be opened on ANY phone/4G/Wi-Fi
          document.getElementById('btn-copy-room-link').onclick = function() {
            var fullUrl = new URL(targetUrl, location.href).href;
            if (navigator.clipboard) {
              navigator.clipboard.writeText(fullUrl).then(function() {
                if (window.showToast) {
                  window.showToast('Đã sao chép liên kết', 'Đã sao chép liên kết đến phòng trên máy chủ hiện tại.', 'success');
                } else {
                  alert('Đã sao chép link phòng đấu giá vào bộ nhớ tạm: ' + fullUrl);
                }
              });
            } else {
              prompt('Link phòng đấu giá:', fullUrl);
            }
          };

          successModal.classList.add('active');
        } else {
          if (window.showToast) {
            window.showToast('Lỗi tạo phòng', 'Không thể tạo phòng đấu giá. Vui lòng thử lại!', 'error');
          } else {
            alert('Không thể tạo phòng đấu giá. Vui lòng thử lại!');
          }
        }
      });

      updateCalculations();
      updateCardPreview();
    })();