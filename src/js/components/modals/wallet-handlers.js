/**
 * AUCTION ENGINE - WALLET & ESCROW MODAL HANDLERS
 * Handles Wallet Top-Up, Withdraw, and 15% Escrow Custody deposit submissions.
 */

let pendingDepositRoomId = null;

function broadcastEscrowDepositMqtt(store, targetRoomId, depositResult) {
  try {
    const client = window.mqttClient;
    const cleanPin = String(targetRoomId || '').replace(/[^0-9]/g, '');
    const topic = window.mqttTopic || ('aurelia/auction/room/' + cleanPin);
    const u = store.getCurrentUser();
    const depObj = depositResult.deposit || {};
    const depPayload = {
      id: depObj.id || ('dep-' + Date.now() + '-' + Math.floor(Math.random() * 1000)),
      roomId: targetRoomId,
      uid: depObj.uid || (u ? u.uid : 'usr-cust'),
      fullName: depObj.fullName || depObj.userName || (u ? u.fullName : 'Nhà Sưu Tầm'),
      userName: depObj.fullName || depObj.userName || (u ? u.fullName : 'Nhà Sưu Tầm'),
      paddleId: depObj.paddleId || (u ? u.paddleId : '#PD-0000'),
      amount: depObj.amount || 150000,
      status: depObj.status || 'LOCKED',
      timestamp: depObj.timestamp || Date.now()
    };

    if (client && client.connected) {
      client.publish(topic, JSON.stringify({
        type: 'NEW_DEPOSIT',
        senderId: window.mqttClientId || ('ae_client_' + Date.now()),
        roomId: targetRoomId,
        deposit: depPayload
      }), { qos: 1 });
    } else if (typeof mqtt !== 'undefined' && typeof mqtt.connect === 'function') {
      const tempC = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
        clientId: 'ae_dep_' + Math.random().toString(16).substring(2, 8),
        clean: true
      });
      tempC.on('connect', function() {
        tempC.publish(topic, JSON.stringify({
          type: 'NEW_DEPOSIT',
          senderId: 'ae_dep_sender',
          roomId: targetRoomId,
          deposit: depPayload
        }), { qos: 1 }, function() {
          setTimeout(function() { tempC.end(); }, 1200);
        });
      });
    }
  } catch (e) {
    console.warn('[MQTT Deposit Broadcast Error]:', e);
  }
}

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
        broadcastEscrowDepositMqtt(store, targetRoomId, res);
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
      } else if (window.showToast) {
        window.showToast('Ký quỹ thất bại', res.message, 'error', 4500, 'ae-escrow-error');
      } else {
        alert(res.message);
      }
    });
  }

  const walletCustomInput = document.getElementById('wallet-custom-input');
  const walletPreviewText = document.getElementById('wallet-preview-text');
  const submitWalletTopupBtn = document.getElementById('btn-submit-wallet-topup');

  if (walletCustomInput && walletPreviewText) {
    walletCustomInput.addEventListener('input', () => {
      const val = Number(walletCustomInput.value);
      const store = window.AureliaApp || window.AuctionStore || window.dbService;
      walletPreviewText.textContent = val > 0 && store ? `Số tiền sẽ nạp: ${store.formatCurrency(val)}` : '';
    });
  }

  document.querySelectorAll('.topup-quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const amt = Number(btn.getAttribute('data-amt'));
      if (walletCustomInput) {
        const curr = Number(walletCustomInput.value) || 0;
        walletCustomInput.value = curr + amt;
        const store = window.AureliaApp || window.AuctionStore || window.dbService;
        if (walletPreviewText && store) {
          walletPreviewText.textContent = `Số tiền sẽ nạp: ${store.formatCurrency(Number(walletCustomInput.value))}`;
        }
      }
    });
  });

  const btnWithdraw = document.getElementById('btn-submit-withdraw-confirm');
  const withdrawInput = document.getElementById('withdraw-custom-input');
  const withdrawPreview = document.getElementById('withdraw-preview-text');

  if (withdrawInput && withdrawPreview) {
    withdrawInput.addEventListener('input', () => {
      const val = Number(withdrawInput.value);
      const store = window.AureliaApp || window.AuctionStore;
      withdrawPreview.textContent = val > 0 && store ? `Số tiền sẽ rút: -${store.formatCurrency(val)}` : '';
    });
  }

  if (btnWithdraw) {
    btnWithdraw.addEventListener('click', () => {
      const amt = Number(withdrawInput ? withdrawInput.value : 0);
      if (!amt || amt <= 0) {
        if (window.showToast) window.showToast('Thiếu số tiền', 'Vui lòng nhập số tiền hợp lệ muốn rút!', 'warning');
        else alert('Vui lòng nhập số tiền hợp lệ!');
        return;
      }
      const store = window.AureliaApp || window.AuctionStore;
      const res = store.withdrawWallet ? store.withdrawWallet(amt) : null;
      if (res && res.success) {
        window.closeModal('modal-withdraw');
        if (window.showToast) {
          window.showToast('Đã cập nhật ví thử nghiệm', `Đã trừ ${store.formatCurrency(amt)}. Số dư còn lại: ${store.formatCurrency(res.balance)}`, 'success', 4000);
        }
        if (typeof window.renderDashboardContent === 'function') window.renderDashboardContent();
        if (typeof window.renderHeader === 'function') window.renderHeader();
      } else if (window.showToast) {
        window.showToast('Rút Tiền Thất Bại', (res && res.message) || 'Số dư không đủ!', 'error', 4000);
      } else {
        alert((res && res.message) || 'Số dư không đủ');
      }
    });
  }

  if (submitWalletTopupBtn) {
    submitWalletTopupBtn.addEventListener('click', () => {
      const amt = Number(walletCustomInput?.value);
      if (!amt || amt <= 0) {
        if (window.showToast) {
          window.showToast('Thiếu số tiền', 'Vui lòng nhập hoặc chọn số tiền bạn muốn nạp vào ví!', 'warning');
        } else {
          alert('Vui lòng nhập số tiền muốn nạp!');
        }
        return;
      }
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
  window.openWithdrawModal = function() {
    const store = window.AureliaApp || window.AuctionStore;
    const user = store ? store.getCurrentUser() : null;
    if (!user) {
      if (window.openAuthModal) window.openAuthModal('login');
      return;
    }
    const el = document.getElementById('modal-withdraw-avail-val');
    if (el) el.textContent = store.formatCurrency(user.walletAvailable || 0);
    const input = document.getElementById('withdraw-custom-input');
    if (input) input.value = '';
    const prev = document.getElementById('withdraw-preview-text');
    if (prev) prev.textContent = '';
    window.openModal('modal-withdraw');
  };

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
    if (input) input.value = '';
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
    document.getElementById('deposit-modal-lot-price').textContent = store.formatCurrency(room.startPrice);
    document.getElementById('deposit-modal-amount-needed').textContent = store.formatCurrency(needed);
    document.getElementById('deposit-modal-user-balance').textContent = store.formatCurrency(user.walletAvailable);

    window.openModal('modal-escrow-deposit');
  };

  window.openDepositModal = window.openEscrowDepositModal;
}
