/**
 * AUCTION ENGINE - DATA ACCESS & SERVICE LAYER (API)
 * Provides asynchronous data methods and business service layer over state and storage.
 */

import { AureliaApp } from '../core/state.js';

export const ApiService = {
  // Rooms & Lots
  async getRooms(filters = {}) {
    let rooms = AureliaApp.getRooms();
    if (filters.status) {
      rooms = rooms.filter(r => r.status === filters.status);
    }
    if (filters.category) {
      rooms = rooms.filter(r => r.category === filters.category);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      rooms = rooms.filter(r => 
        (r.title && r.title.toLowerCase().includes(q)) ||
        (r.roomPin && r.roomPin.includes(q)) ||
        (r.category && r.category.toLowerCase().includes(q))
      );
    }
    return rooms;
  },

  async getRoomById(idOrPin) {
    return AureliaApp.getRoom(idOrPin);
  },

  async createRoom(roomData) {
    return AureliaApp.createRoom(roomData);
  },

  async updateRoom(roomId, patch) {
    return AureliaApp.updateRoom(roomId, patch);
  },

  async startAuction(roomId, durationMinutes) {
    return AureliaApp.startAuction(roomId, durationMinutes);
  },

  async settleAuction(roomId) {
    return AureliaApp.settleAuction(roomId);
  },

  // Bidding & Escrow
  async placeBid(roomId, amount, bidType = 'NORMAL') {
    return AureliaApp.placeBid(roomId, amount, bidType);
  },

  async depositEscrow(roomId, amount) {
    return AureliaApp.depositEscrow(roomId, amount);
  },

  async getBids(roomId) {
    return AureliaApp.getBids(roomId);
  },

  async getDeposits(roomId) {
    return AureliaApp.getDeposits(roomId);
  },

  // User & Identity
  async getCurrentUser() {
    return AureliaApp.getCurrentUser();
  },

  async login(emailOrName, password) {
    return AureliaApp.login(emailOrName, password);
  },

  async logout() {
    return AureliaApp.logout();
  },

  async register(fullName, email, password, initialBalance) {
    return AureliaApp.register(fullName, email, password, initialBalance);
  },

  // Wallet
  async topupWallet(amount, method) {
    return AureliaApp.topupWallet(amount, method);
  },

  async withdrawWallet(amount, method) {
    return AureliaApp.withdrawWallet(amount, method);
  },

  async getTransactions() {
    return AureliaApp.getTransactions();
  },

  // Watchlist & Notifications
  async getWatchlist() {
    return AureliaApp.getWatchlist();
  },

  async toggleWatchlist(idOrPin) {
    return AureliaApp.toggleWatchlist(idOrPin);
  },

  async getNotifications() {
    return AureliaApp.getNotifications();
  },

  async markNotifsAsRead() {
    return AureliaApp.markNotifsAsRead();
  }
};

export default ApiService;
