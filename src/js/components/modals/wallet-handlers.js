/**
 * AUCTION ENGINE - WALLET & ESCROW MODAL HANDLERS
 * Handles Wallet Top-Up and 15% Escrow Custody deposit submissions.
 */

import { showToast } from '../../core/utils.js';
import {
  attachNumericNormalizeInput,
  normalizeLeadingZerosNumeric,
  validatePositiveAmount,
  setFieldError
} from '../../utils/auth-validation.js';

let pendingDepositRoomId = null;

export function bindWalletAndEscrowEvents() {
  const confirmDepositBtn = document.getElementById('btn-confirm-submit-deposit');
  if (confirmDepositBtn) {
    confirmDepositBtn.addEventListener('click', () => {
      const targetRoomId = pendingDepositRoomId || window.roomId;
      if (!targetRoomId) return;
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;

      const res = store.submitDeposit(targetRoomId);
      const room = store.getRoom ? store.getRoom(targetRoomId) : null;
      const needed = (room && room.depositAmount) || Math.round(((room && room.startPrice) || 0) * 0.15);
      const pinLabel = (room && (room.roomPin || room.roomId)) ? (' #' + (room.roomPin || room.roomId)) : '';

      if (res.success) {
        window.__aeLastDepositToastAt = Date.now();
        if (window.showToast) {
          if (res.deposit) {
            const lockedAmt = res.deposit.amount || needed;
            window.showToast(
              'Ký quỹ thành công',
              `Đã tạm khóa ${store.formatCurrency(lockedAmt)} (15%) cho phiên${pinLabel}.`,
              'success',
              4000,
              'ae-escrow-deposit'
            );
          } else {
            window.showToast(
              'Đã xác nhận ký quỹ',
              res.message || 'Thẻ đấu giá của bạn đã được kích hoạt.',
              'info',
              3500,
              'ae-escrow-deposit'
            );
          }
        }
        window.closeModal('modal-escrow-deposit');
        if (typeof window.renderRoom === 'function') {
          window.renderRoom();
          if (typeof window.switchRoomTab === 'function') window.switchRoomTab('deposits');
        }
        if (typeof window.renderHeader === 'function') window.renderHeader();
      } else if (res.insufficientFunds) {
        if (window.showToast) {
          window.showToast(
            'Số dư không đủ để ký quỹ',
            `Cần tối thiểu ${store.formatCurrency(needed)} (15%) cho phiên${pinLabel}.`,
            'error',
            4500,
            'ae-escrow-insufficient',
            {
              label: 'Nạp ví ngay →',
              onClick: () => window.openWalletModal?.()
            }
          );
        }
        window.closeModal('modal-escrow-deposit');
        window.openWalletModal();
      } else {
        showToast('Ký quỹ thất bại', res.message, 'error', 4500, 'ae-escrow-error');
      }
    });
  }

  const walletCustomInput = document.getElementById('wallet-custom-input');
  const walletPreviewText = document.getElementById('wallet-preview-text');
  const submitWalletTopupBtn = document.getElementById('btn-submit-wallet-topup');

  if (walletCustomInput) {
    attachNumericNormalizeInput(walletCustomInput, (normalized) => {
      const val = Number(normalized);
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (walletPreviewText) {
        walletPreviewText.textContent = val > 0 && store ? `Số tiền sẽ nạp: ${store.formatCurrency(val)}` : '';
      }
      if (walletCustomInput.classList.contains('is-invalid')) {
        setFieldError(walletCustomInput, validatePositiveAmount(normalized, 'Số tiền nạp'));
      }
    });
  }

  document.querySelectorAll('.topup-quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const amt = Number(btn.getAttribute('data-amt'));
      if (walletCustomInput) {
        const curr = Number(normalizeLeadingZerosNumeric(walletCustomInput.value)) || 0;
        const nextNormalized = normalizeLeadingZerosNumeric(String(curr + amt));
        walletCustomInput.value = nextNormalized;
        setFieldError(walletCustomInput, '');
        const store = window.AureliaApp || window.AuctionStore || window.dbService;
        if (walletPreviewText && store) {
          walletPreviewText.textContent = `Số tiền sẽ nạp: ${store.formatCurrency(Number(nextNormalized))}`;
        }
      }
    });
  });

  if (submitWalletTopupBtn) {
    submitWalletTopupBtn.addEventListener('click', () => {
      const normalized = normalizeLeadingZerosNumeric(walletCustomInput?.value);
      if (walletCustomInput && walletCustomInput.value !== normalized) {
        walletCustomInput.value = normalized;
      }
      const err = validatePositiveAmount(normalized, 'Số tiền nạp');
      if (err) {
        setFieldError(walletCustomInput, err);
        walletCustomInput?.focus();
        showToast('Số tiền chưa hợp lệ', err, 'warning');
        return;
      }
      const amt = Number(normalized) || 0;
      setFieldError(walletCustomInput, '');
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      if (!store) return;
      const res = store.topupWallet(amt);
      if (res && res.success) {
        if (window.showToast) {
          window.showToast('Nạp tiền thành công', `Đã nạp thành công ${store.formatCurrency(amt)} vào ví khả dụng!`, 'success');
        }
        window.closeModal('wallet-modal');
        if (typeof window.renderHeader === 'function') window.renderHeader();
        walletCustomInput.value = '';
        walletCustomInput.dispatchEvent(new Event('input'));
      } else if (window.showToast) {
        window.showToast('Chưa nạp được ví', res?.message || 'Vui lòng thử lại.', 'error');
      }
    });
  }
}

export function setupWalletHandlers() {
  window.openWalletModal = function() {
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    const user = store ? store.getCurrentUser() : null;
    if (user) {
      const modalVal = document.getElementById('modal-wallet-curr-val');
      const modalEscrow = document.getElementById('modal-wallet-escrow-val');
      if (modalVal) modalVal.textContent = store.formatCurrency(user.walletAvailable);
      if (modalEscrow) modalEscrow.textContent = store.formatCurrency(user.walletEscrow || 0);
    } else {
      window.openAuthModal('login');
      if (window.showToast) {
        window.showToast('Yêu cầu tài khoản', 'Vui lòng đăng nhập để xem và nạp tiền vào ví của bạn!', 'info');
      }
      return;
    }
    const input = document.getElementById('wallet-custom-input');
    if (input) {
      input.value = '';
      setFieldError(input, '');
    }
    const preview = document.getElementById('wallet-preview-text');
    if (preview) preview.textContent = '';
    window.openModal('wallet-modal');
  };

  window.openEscrowDepositModal = function(roomId) {
    pendingDepositRoomId = roomId;
    const store = window.AureliaApp || window.AuctionStore || window.dbService;
    const room = store ? store.getRoom(roomId) : null;
    const user = store ? store.getCurrentUser() : null;

    if (!user) {
      window.openAuthModal('login');
      if (window.showToast) {
        window.showToast('Yêu cầu đăng nhập', 'Quý khách vui lòng đăng nhập hoặc đăng ký để nộp cọc và nhận mã thẻ đấu giá!', 'info');
      }
      return;
    }

    if (!room) return;

    const needed = room.depositAmount || Math.round(room.startPrice * 0.15);
    const available = Number(user.walletAvailable || 0);
    const remaining = available - Number(needed || 0);
    document.getElementById('deposit-modal-lot-price').textContent = store.formatCurrency(room.startPrice);
    document.getElementById('deposit-modal-amount-needed').textContent = store.formatCurrency(needed);
    document.getElementById('deposit-modal-user-balance').textContent = store.formatCurrency(available);
    const remainingEl = document.getElementById('deposit-modal-remaining-balance');
    if (remainingEl) {
      remainingEl.textContent = remaining >= 0
        ? store.formatCurrency(remaining)
        : ('Thiếu ' + store.formatCurrency(Math.abs(remaining)));
      remainingEl.classList.toggle('is-insufficient', remaining < 0);
    }

    window.openModal('modal-escrow-deposit');
  };

  window.openDepositModal = window.openEscrowDepositModal;
}
