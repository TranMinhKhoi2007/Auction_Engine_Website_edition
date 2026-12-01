/**
 * AUCTION ENGINE - MASTER MODALS CONTROLLER & ORCHESTRATOR
 * Stitches modular dialog templates and delegates interactions to domain modal handlers.
 */

import { renderEnterPinModal } from './pin-modal.js';
import { renderAuthModal } from './auth-modal.js';
import { renderEscrowDepositModal } from './escrow-modal.js';
import { renderWalletModal } from './wallet-modal.js';
import { renderWithdrawModal } from './withdraw-modal.js';
import { renderAuctionResultModal } from './result-modal.js';
import { renderRoomInviteModal } from './invite-modal.js';
import { renderNotificationsModal } from './notif-modal.js';
import { renderWatchlistModal } from './watchlist-modal.js';
import { renderAdminRejectReasonModal } from './admin-reject-modal.js';
import { renderPrintCertificateModal } from './cert-modal.js';

import { setupDialogManager, initDialogLifecycle } from './dialog-manager.js';
import { bindAuthModalEvents, setupAuthHandlers } from './auth-handlers.js';
import { bindWalletAndEscrowEvents, setupWalletHandlers } from './wallet-handlers.js';
import { bindPinModalEvents, setupRoomModalHandlers } from './room-modal-handlers.js';
import { setupNotificationsHandlers } from './notif-handlers.js';

export function renderModals() {
  let modalContainer = document.getElementById('modals-container');
  if (!modalContainer) {
    modalContainer = document.createElement('div');
    modalContainer.id = 'modals-container';
    document.body.appendChild(modalContainer);
  }

  if (modalContainer.querySelector('#modal-auth')) return;

  modalContainer.innerHTML = [
    renderEnterPinModal(),
    renderAuthModal(),
    renderEscrowDepositModal(),
    renderWalletModal(),
    renderWithdrawModal(),
    renderAuctionResultModal(),
    renderRoomInviteModal(),
    renderNotificationsModal(),
    renderWatchlistModal(),
    renderAdminRejectReasonModal(),
    renderPrintCertificateModal()
  ].join('\n');

  bindPinModalEvents();
  bindAuthModalEvents();
  bindWalletAndEscrowEvents();
}

setupDialogManager();
setupAuthHandlers();
setupWalletHandlers();
setupRoomModalHandlers();
setupNotificationsHandlers();

if (typeof window !== 'undefined') {
  window.renderModals = renderModals;
}

initDialogLifecycle(renderModals);

export default renderModals;
