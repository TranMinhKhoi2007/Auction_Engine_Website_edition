/**
 * AUCTION ENGINE - CORE AUCTION STORE
 * Escrow custody, bidding + anti-sniping, rooms, accounts, watchlist, and admin actions.
 */

import { showToast, notifyWatchlistChange, matchesRoomRecord } from './utils.js';
import { formatCountdown, formatDate } from './formatters.js';
import { authService } from './auth.js';
import { catalogPhoto } from './catalog-photo.js';
import {
  STORAGE_KEYS,
  getLotStatus,
  generateFallbackSVG,
  getInitialUsers,
  buildInitialSeedBundle,
  getInitialRooms,
  getInitialBids,
  getInitialDeposits,
  getInitialServerRooms,
  getInitialNotifications,
  getInitialCategories,
  getInitialAuditLogs,
  getInitialTransactions
} from './seed-data.js';
import { attachNotificationMethods } from './notifications.js';

export function createCoreStore({ localStorage, sharedBrowser }) {
  // Safe BroadcastChannel with fallback
  var broadcastChannel = null;
  try {
    if (typeof window.BroadcastChannel === 'function') {
      broadcastChannel = new window.BroadcastChannel('aurelia_realtime_sync');
    }
  } catch (e) {
    console.warn('[AureliaApp] BroadcastChannel not supported, relying on storage event fallback.');
  }

  function AppCore() {
    this.subscribers = [];
    if (sharedBrowser) return;
    this.init();
    this.setupSyncListeners();
    this.setupGlobalRoomSync();
  }

  AppCore.prototype.getLotStatus = getLotStatus;
  AppCore.prototype.getInitialServerRooms = getInitialServerRooms;

  AppCore.prototype.resetDemoStorage = function (preserveSession) {
    try {
      var seed = buildInitialSeedBundle(true);
      localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(seed.rooms));
      localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(seed.bids));
      localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(seed.deposits));

      // Reset escrow trên danh sách users (giữ lại tài khoản custom nếu user đã đăng ký)
      var initialUsers = getInitialUsers();
      var existingUsersRaw = localStorage.getItem(STORAGE_KEYS.USERS);
      var existingUsers = existingUsersRaw ? JSON.parse(existingUsersRaw) : [];
      var customUsers = Array.isArray(existingUsers)
        ? existingUsers.filter(function (u) {
            return u && !initialUsers.some(function (iu) { return iu.uid === u.uid; });
          }).map(function (u) {
            return Object.assign({}, u, { walletEscrow: 0 });
          })
        : [];
      var mergedUsers = initialUsers.concat(customUsers);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(mergedUsers));

      if (preserveSession !== false) {
        var curr = this.getCurrentUser();
        if (curr) {
          curr.walletEscrow = 0;
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(curr));
          localStorage.setItem('ae_active_session_user', JSON.stringify(curr));
          localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(curr));
        }
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        localStorage.removeItem('ae_active_session_user');
        localStorage.removeItem('AE_V3_CURRENT_USER');
      }

      // Xóa key cũ (legacy) tránh đè dữ liệu
      localStorage.removeItem('AURELIA_ROOMS_V4');
      localStorage.removeItem('AURELIA_DEPOSITS_V4');
      localStorage.removeItem('AURELIA_BIDS_V4');

      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(getInitialNotifications()));
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(getInitialCategories()));
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(getInitialAuditLogs()));
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(getInitialTransactions()));
      localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify([]));
      this.broadcast('STORAGE_RESET', { rooms: seed.rooms });
      return seed;
    } catch (e) {
      console.error('[AppCore] resetDemoStorage error:', e);
      return null;
    }
  };

  AppCore.prototype.init = function () {
    try {
      var seed;
      if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(getInitialUsers()));
      }
      // Guest mode by default: Khong tu dong dang nhap khi nguoi dung moi truy cap.
      // Nguoi dung moi hoac nguoi nhan link chia se se o trang thai Khach (Guest - Chua dang nhap)
      // cho den khi chu dong Dang Nhap hoac Dang Ky tai khoan cua rieng minh.
      if (!localStorage.getItem(STORAGE_KEYS.ROOMS)) {
        localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify((seed ||= buildInitialSeedBundle(false)).rooms));
      }
      if (!localStorage.getItem(STORAGE_KEYS.BIDS)) {
        localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify((seed ||= buildInitialSeedBundle(false)).bids));
      }
      if (!localStorage.getItem(STORAGE_KEYS.DEPOSITS)) {
        localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify((seed ||= buildInitialSeedBundle(false)).deposits));
      }
      if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
        localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(getInitialNotifications()));
      }
      if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
        localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(getInitialCategories()));
      }
      if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) {
        localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(getInitialAuditLogs()));
      }
      if (!localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)) {
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(getInitialTransactions()));
      }
      if (!localStorage.getItem(STORAGE_KEYS.WATCHLIST)) {
        localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify([]));
      }
    } catch (e) {
      console.error('[AppCore] Storage access error:', e);
    }
  };

  AppCore.prototype.setupSyncListeners = function () {
    var self = this;
    if (broadcastChannel) {
      broadcastChannel.onmessage = function (event) {
        if (event && event.data) {
          self.notify(event.data.type, event.data.payload);
        }
      };
    }

    // Storage event for multi-tab fallback
    window.addEventListener('storage', function (e) {
      if (e.key && /^(AURELIA_|AE_|ae_active_session_user$)/.test(e.key)) {
        self.notify('STORAGE_SYNC', { key: e.key });
      }
    });
  };

  AppCore.prototype.broadcast = function (type, payload) {
    var msg = { type: type, payload: payload, senderId: Date.now() };
    if (broadcastChannel) {
      try { broadcastChannel.postMessage(msg); } catch (e) {}
    }
    this.notify(type, payload);
  };

  AppCore.prototype.subscribe = function (cb) {
    if (typeof cb === 'function') {
      this.subscribers.push(cb);
    }
    var self = this;
    return function () {
      self.subscribers = self.subscribers.filter(function (fn) { return fn !== cb; });
    };
  };

  AppCore.prototype.notify = function (type, payload) {
    for (var i = 0; i < this.subscribers.length; i++) {
      try {
        this.subscribers[i]({ type: type, payload: payload });
      } catch (err) {
        console.error('[AppCore] Subscriber notification error:', err);
      }
    }
  };

  // =========================================================================
  // ROOMS & AUCTIONS MANAGEMENT
  // =========================================================================
  const catalogImageUpdates = {
    'room-101': ['assets/images/patek_nautilus_gold.webp', 'assets/images/nautilus-5711r.webp'],
    'room-102': ['https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=1200&q=85', 'assets/images/gt3rs-weissach.webp'],
    'room-104': ['https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1200&q=85', 'assets/images/f8-tributo.webp'],
    'room-107': ['https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=1200&q=85', 'assets/images/royal-oak-gold.webp'],
    'room-108': ['https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=85', 'assets/images/amg-black-series.webp'],
    'room-109': ['https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=85', 'assets/images/ming-blue-vase.webp'],
    'room-110': ['https://cdn.rmsothebys.com/6/7/8/6/a/a/6786aaa897f32edd7a0eebe994e3fb8a7f7bb72c.webp', 'assets/images/ferrari-250-gto.webp'],
    'room-112': ['https://images.unsplash.com/photo-1587836374828-4dbafa94cf0e?auto=format&fit=crop&w=1200&q=85', 'assets/images/daytona-6239.webp'],
    'room-113': ['https://xehay.vn/uploads/images/2025/7/04/Xehay_phantom%208_290725_5.jpg', 'assets/images/rolls-royce-phantom-viii.webp'],
    'room-114': ['https://images.unsplash.com/photo-1527281400683-1aae777175f8?auto=format&fit=crop&w=1200&q=85', 'assets/images/macallan-genesis.webp'],
    'room-103': ['https://images.unsplash.com/photo-1547996160-81dfa63595aa?auto=format&fit=crop&w=1200&q=85', 'assets/images/daytona-platinum.webp'],
    'room-105': ['https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85', 'assets/images/leica-m6-titanium.webp'],
    'room-111': ['https://images.unsplash.com/photo-1523170335258-f5ed11844a49?auto=format&fit=crop&w=1000&q=85', 'assets/images/aquanaut-5167a.webp']
  };

  AppCore.prototype.getRooms = function () {
    try {
      var data = localStorage.getItem(STORAGE_KEYS.ROOMS);
      var parsed = data ? JSON.parse(data) : null;
      if (!Array.isArray(parsed)) {
        var initial = getInitialRooms();
        localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(initial));
        return initial;
      }
      return parsed.map(function(r) {
        const update = catalogImageUpdates[r.roomId];
        if (update && r.images?.[0] === update[0]) r.images[0] = update[1];
        if (Array.isArray(r.images)) {
          r.images = r.images.map(function(img) {
            return typeof img === 'string' ? catalogPhoto(img) : img;
          });
        }
        if (r.status !== 'PENDING_APPROVAL') r.status = (typeof getLotStatus === "function") ? getLotStatus(r) : r.status;
        return r;
      });
    } catch (e) {
      return getInitialRooms();
    }
  };

  AppCore.prototype.getRoom = function (idOrPin) {
    if (!idOrPin) return null;
    var clean = String(idOrPin).replace('#', '').trim().toLowerCase();
    var rooms = this.getRooms();
    return rooms.find(function (r) {
      return String(r.roomId).toLowerCase() === clean ||
             String(r.id).toLowerCase() === clean ||
             String(r.roomPin) === clean ||
             String(r.lotNumber) === clean;
    }) || null;
  };

  var _roomSeq = 0;

  AppCore.prototype.createRoom = function (data) {
    var rooms = this.getRooms();
    var currentUser = this.getCurrentUser();
    var pin = String(Math.floor(100000 + Math.random() * 900000));
    while (rooms.some(function (r) { return String(r.roomPin) === pin; })) {
      pin = String(Math.floor(100000 + Math.random() * 900000));
    }
    var startPrice = Number(data.startPrice) || 100000000;
    var stepPrice = Number(data.stepPrice) || Math.max(5000000, Math.round(startPrice * 0.05));
    var depositAmount = Math.round(startPrice * 0.15); // 15% cọc
    var totalSeconds = Number(data.durationSeconds);
    if (!totalSeconds) {
      totalSeconds = Math.round((Number(data.durationMinutes) || 15) * 60);
    }
    var duration = totalSeconds / 60;
    var uniq = Date.now() + '-' + (++_roomSeq);

    var newRoom = {
      roomId: 'room-' + uniq,
      id: 'lot-' + uniq,
      lotNumber: String(rooms.length + 101),
      roomPin: pin,
      title: data.title || 'Vật phẩm đấu giá mới',
      category: data.category || 'luxury',
      categoryName: data.categoryName || 'Tài sản Cao cấp',
      shortDesc: data.shortDesc || '',
      startPrice: startPrice,
      currentPrice: startPrice,
      stepPrice: stepPrice,
      depositAmount: depositAmount,
      status: 'WAITING', // Bắt buộc WAITING
      durationMinutes: duration,
      durationSeconds: totalSeconds,
      startTime: null,   // Chưa bắt đầu
      endTime: null,     // Chưa bắt đầu
      featured: false,
      isNewCreated: true,
      images: (data.images && data.images.length > 0) ? data.images : [generateFallbackSVG(data.title, data.categoryName)],
      sellerId: currentUser ? currentUser.uid : 'usr-thang-6651',
      sellerName: currentUser ? currentUser.fullName : 'Phạm Ngọc Thắng',
      sellerPaddleId: currentUser ? currentUser.paddleId : '#PD-6651',
      leaderUid: '',
      leaderName: '',
      leaderPaddleId: '',
      participantsCount: 0,
      specs: data.specs || {
        'Xuất xứ': data.origin || 'Chưa cung cấp',
        'Năm sản xuất': data.year || 'Chưa cung cấp',
        'Tình trạng': 'Mới đưa lên sàn đấu giá'
      },
      appraisal: {}
    };

    rooms.unshift(newRoom);
    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
    this.broadcast('ROOM_CREATED', { room: newRoom });
    return { success: true, room: newRoom };
  };

  
  AppCore.prototype.upsertRoom = function (room) {
    if (!room) return null;
    var pin = String(room.roomPin || room.roomId);
    var rooms = this.getRooms();
    var idx = rooms.findIndex(function (r) {
      return String(r.roomPin) === pin || String(r.roomId) === String(room.roomId);
    });
    if (idx !== -1) {
      for (var k in room) {
        if (room.hasOwnProperty(k)) rooms[idx][k] = room[k];
      }
      room = rooms[idx];
    } else {
      rooms.unshift(room);
    }
    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
    this.broadcast('ROOM_UPDATED', { room: room, roomId: room.roomId });
    return room;
  };

  AppCore.prototype.updateRoom = function (roomId, patch) {
    var rooms = this.getRooms();
    var idx = rooms.findIndex(function (r) { return r.roomId === roomId || r.roomPin === roomId; });
    if (idx === -1) return null;

    for (var key in patch) {
      if (patch.hasOwnProperty(key)) {
        rooms[idx][key] = patch[key];
      }
    }

    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
    this.broadcast('ROOM_UPDATED', { room: rooms[idx], roomId: rooms[idx].roomId });
    return rooms[idx];
  };

  // Delete Room by Admin (Xóa vĩnh viễn phiên)
  AppCore.prototype.deleteRoom = function (roomId) {
    if (!roomId) return false;
    var target = String(roomId).replace('#', '').trim().toLowerCase();
    var rooms = this.getRooms();
    var initialLen = rooms.length;
    var deletedRoom = null;

    var filtered = rooms.filter(function (r) {
      var match = String(r.roomId).toLowerCase() === target ||
                  String(r.id || '').toLowerCase() === target ||
                  String(r.roomPin || '').toLowerCase() === target;
      if (match) deletedRoom = r;
      return !match;
    });

    if (filtered.length !== initialLen) {
      localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(filtered));
      if (deletedRoom) {
        var delUsers = this.getUsers();
        var delSellerId = deletedRoom.sellerId;
        var delNotified = {};
        if (delSellerId) {
          delNotified[delSellerId] = true;
          this.addNotificationForUser(delSellerId, {
            category: 'system',
            color: 'red',
            title: 'Phiên đấu giá đã bị hủy',
            message: 'Phiên #LOT-' + (deletedRoom.lotNumber || deletedRoom.roomPin || deletedRoom.roomId) + ' [' + deletedRoom.title + '] đã bị hủy bởi quản trị viên. Toàn bộ tiền ký quỹ đã được hoàn lại.',
            link: 'dashboard.html?tab=buy-sell-history'
          });
        }
        delUsers.forEach(function (u) {
          if (!u || !u.uid || delNotified[u.uid]) return;
          var wl = this.getWatchlist(u.uid);
          if (wl.indexOf(deletedRoom.roomId) > -1 || (deletedRoom.roomPin && wl.indexOf(deletedRoom.roomPin) > -1)) {
            delNotified[u.uid] = true;
            this.addNotificationForUser(u.uid, {
              category: 'system',
              color: 'red',
              title: 'Phiên đấu giá đã bị hủy',
              message: 'Phiên #LOT-' + (deletedRoom.lotNumber || deletedRoom.roomPin || deletedRoom.roomId) + ' [' + deletedRoom.title + '] đã bị hủy bởi quản trị viên.',
              link: 'auctions.html'
            });
          }
        }, this);
      }
      this.broadcast('ROOM_DELETED', { roomId: roomId, deletedRoom: deletedRoom });
      try {
        window.dispatchEvent(new CustomEvent('aurelia:rooms-updated', { detail: { rooms: filtered, deletedId: roomId } }));
      } catch (e) {}

      // Add audit log
      var curr = this.getCurrentUser();
      var actor = curr ? (curr.fullName + ' (' + (curr.paddleId || '#PD-6651') + ')') : 'Quản Trị Viên';
      if (typeof this.addAuditLog === 'function') {
        this.addAuditLog({
          action: 'ROOM_DELETED',
          title: 'Xóa phiên đấu giá',
          desc: actor + ' đã xóa vĩnh viễn phiên ' + (deletedRoom ? deletedRoom.title : roomId),
          timestamp: new Date().toISOString()
        });
      }
      return true;
    }
    return false;
  };

  // Start Auction by Host (Khai mạc)
  AppCore.prototype.startAuction = function (roomId, durationMinutes) {
    var room = this.getRoom(roomId);
    if (!room) return null;

    var totalMs = 0;
    if (durationMinutes) {
      totalMs = Math.round(Number(durationMinutes) * 60000);
    } else if (room.durationSeconds) {
      totalMs = room.durationSeconds * 1000;
    } else {
      var dur = Number(room.durationMinutes || 15);
      totalMs = Math.round(dur * 60000);
    }
    if (totalMs < 10000) totalMs = 60000; // minimum safeguard

    var startTime = new Date().toISOString();
    var endTime = new Date(Date.now() + totalMs).toISOString();

    var updated = this.updateRoom(room.roomId, {
      status: 'LIVE',
      durationMinutes: totalMs / 60000,
      durationSeconds: Math.round(totalMs / 1000),
      startTime: startTime,
      endTime: endTime
    });

    this.notifyWatchlistRoomLive(updated || room);
    this.broadcast('AUCTION_STARTED', { roomId: room.roomId, room: updated });
    return updated;
  };

  // Settle Auction (Chốt Phiên)
  
  AppCore.prototype.reopenAuction = function (roomId, durationMinutes) {
    var room = this.getRoom(roomId);
    if (!room) return null;
    var dur = Number(durationMinutes) || 15;
    var newEndTime = new Date(Date.now() + dur * 60000).toISOString();
    var updated = this.updateRoom(room.roomId || room.id, {
      status: 'LIVE',
      startTime: new Date().toISOString(),
      endTime: newEndTime,
      durationMinutes: dur,
      durationSeconds: dur * 60,
      settleOutcome: null,
      settledAt: null
    });
    this.broadcast('AUCTION_REOPENED', { roomId: room.roomId, room: updated });
    return updated;
  };

  AppCore.prototype.settleAuction = function (roomId) {
    var room = this.getRoom(roomId);
    if (!room) return null;

    // Idempotent settlement guard: prevent double charging/refunding
    if (room.status === 'ENDED' && room.settledAt && room.settleOutcome) {
      return room;
    }

    var bids = this.getBids(room.roomId);
    var winningBid = (bids && bids.length > 0) ? bids[0] : null;
    var finalPrice = winningBid ? Number(winningBid.amount) : Number(room.currentPrice || room.startPrice || 0);
    var winnerUid = winningBid ? (winningBid.bidderUid || winningBid.uid) : (room.leaderUid || '');
    var winnerName = winningBid ? winningBid.bidderName : (room.leaderName || '');
    var winnerPaddleId = winningBid ? winningBid.paddleId : (room.leaderPaddleId || '');

    var deposits = this.getDeposits();
    var users = this.getUsers();
    var allRooms = this.getRooms();
    var currUser = this.getCurrentUser();
    var self = this;

    var settleOutcome = winnerUid ? 'SOLD' : 'NO_BIDS';
    var settledAt = new Date().toISOString();

    // Pre-check winner solvency when there is a winning bidder
    var winnerDepositRecord = winnerUid ? deposits.find(function (dep) {
      return matchesRoomRecord(dep, room) && dep.uid === winnerUid && dep.status === 'LOCKED';
    }) : null;

    var winnerCanPay = true;
    var winnerUserRecord = winnerUid ? users.find(function (u) { return u.uid === winnerUid; }) : null;

    if (winnerUid && winnerUserRecord) {
      var winnerDepositPaid = winnerDepositRecord ? (Number(winnerDepositRecord.amount) || 0) : Math.round((Number(room.startPrice) || 0) * 0.15);
      var remaining85Check = Math.max(0, finalPrice - winnerDepositPaid);
      if ((Number(winnerUserRecord.walletAvailable) || 0) < remaining85Check) {
        winnerCanPay = false;
        settleOutcome = 'PAYMENT_DEFAULT';
      }
    }

    var updated = this.updateRoom(room.roomId, {
      status: 'ENDED',
      isFullyPaid: settleOutcome === 'SOLD',
      settleOutcome: settleOutcome,
      settledAt: settledAt,
      currentPrice: finalPrice,
      finalPrice: settleOutcome === 'SOLD' ? finalPrice : 0,
      amount: settleOutcome === 'SOLD' ? finalPrice : 0,
      winnerUid: settleOutcome === 'SOLD' ? winnerUid : '',
      winnerName: settleOutcome === 'SOLD' ? winnerName : '',
      winnerPaddleId: settleOutcome === 'SOLD' ? winnerPaddleId : '',
      defaultedWinnerUid: settleOutcome === 'PAYMENT_DEFAULT' ? winnerUid : undefined
    });

    // Stage 5: Full deterministic escrow settlement & refund reconciliation
    deposits.forEach(function (dep) {
      if (matchesRoomRecord(dep, room) && dep.status === 'LOCKED') {
        if (winnerUid && dep.uid === winnerUid) {
          var depositPaid = Number(dep.amount) || Math.round((Number(room.startPrice) || 0) * 0.15);
          if (!winnerCanPay) {
            dep.status = 'FORFEITED';
            if (winnerUserRecord) {
              winnerUserRecord.walletEscrow = Math.max(0, (winnerUserRecord.walletEscrow || 0) - depositPaid);
              self.addTransaction({
                uid: winnerUserRecord.uid,
                type: 'SETTLEMENT_DEFAULT',
                method: 'Tạm Thu Cọc Ký Quỹ (Không Đủ Thanh Toán)',
                amount: depositPaid,
                title: 'Không đủ số dư tất toán phiên #' + (room.roomPin || room.roomId) + ' (Tịch thu cọc)',
                status: 'FORFEITED'
              });
              if (currUser && currUser.uid === winnerUserRecord.uid) {
                currUser.walletEscrow = winnerUserRecord.walletEscrow;
                localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currUser));
              }
              self.addNotificationForUser(winnerUserRecord.uid, {
                category: 'auction',
                color: 'red',
                title: 'Chưa đủ số dư tất toán',
                message: 'Phiên [' + room.title + '] đã kết thúc nhưng số dư khả dụng chưa đủ để tất toán 85% còn lại.',
                link: 'dashboard.html?tab=won-lots'
              });
            }
          } else {
            dep.status = 'APPLIED_TO_WIN';
            if (winnerUserRecord) {
              var remaining85 = Math.max(0, finalPrice - depositPaid);
              winnerUserRecord.walletAvailable = Math.max(0, (winnerUserRecord.walletAvailable || 0) - remaining85);
              winnerUserRecord.walletEscrow = Math.max(0, (winnerUserRecord.walletEscrow || 0) - depositPaid);
              self.addTransaction({
                uid: winnerUserRecord.uid,
                type: 'SETTLEMENT',
                method: 'Ví Escrow & Số Dư Khả Dụng',
                amount: finalPrice,
                title: 'Tất toán 100% phiên thắng đấu giá #' + (room.roomPin || room.roomId),
                status: 'COMPLETED'
              });
              self.addItemToVault(winnerUserRecord.uid, {
                id: 'vault-' + (room.roomPin || room.roomId),
                roomId: room.roomId,
                roomPin: room.roomPin,
                title: room.title,
                categoryName: room.categoryName || 'Tài Sản Đấu Giá',
                image: (room.images && room.images[0]) || 'assets/images/patek_nautilus_gold.webp',
                estimatedValue: finalPrice,
                wonAt: settledAt,
                status: 'OFFICIALLY_OWNED'
              });
              if (currUser && currUser.uid === winnerUserRecord.uid) {
                currUser.walletAvailable = winnerUserRecord.walletAvailable;
                currUser.walletEscrow = winnerUserRecord.walletEscrow;
                localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currUser));
              }
              self.addNotificationForUser(winnerUserRecord.uid, {
                category: 'finance',
                color: 'green',
                title: 'Tất toán & Cấp chứng thư',
                message: 'Đã xác nhận thanh toán 100% cho [' + room.title + ']. Chứng thư sở hữu đã sẵn sàng trong Kho đồ.',
                link: 'dashboard.html?tab=vault'
              });
              self.addNotificationForUser(winnerUserRecord.uid, {
                category: 'auction',
                color: 'green',
                title: 'Chúc mừng trúng đấu giá',
                message: 'Chúc mừng! Bạn đã thắng phiên [' + room.title + '] với giá gõ búa ' + self.formatCurrency(finalPrice) + '. Vui lòng hoàn tất thanh toán.',
                link: 'dashboard.html?tab=won-lots'
              });
            }
          }
        } else {
          // Loser or no-bids: 100% deposit refunded
          dep.status = 'REFUNDED';
          var loser = users.find(function (u) { return u.uid === dep.uid; });
          if (loser) {
            loser.walletAvailable = (loser.walletAvailable || 0) + dep.amount;
            loser.walletEscrow = Math.max(0, (loser.walletEscrow || 0) - dep.amount);
            self.addTransaction({
              uid: loser.uid,
              type: 'REFUND',
              method: 'Hoàn Tiền Ký Quỹ Escrow 100%',
              amount: dep.amount,
              title: '+' + self.formatCurrency(dep.amount) + ' | ĐÃ HOÀN TIỀN CỌC 100% VỀ TÀI KHOẢN (Kết thúc phiên #' + (room.roomPin || room.roomId) + ')',
              status: 'REFUNDED'
            });
            if (currUser && currUser.uid === loser.uid) {
              currUser.walletAvailable = loser.walletAvailable;
              currUser.walletEscrow = loser.walletEscrow;
              localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currUser));
            }
            self.addNotificationForUser(loser.uid, {
              category: 'finance',
              color: 'green',
              title: 'Hoàn tiền ký quỹ tự động',
              message: 'Đã hoàn ' + self.formatCurrency(dep.amount) + ' tiền ký quỹ từ phiên #LOT-' + (room.lotNumber || room.roomPin || room.roomId) + ' về số dư khả dụng.',
              link: 'dashboard.html?tab=escrow-history'
            });
            self.addNotificationForUser(loser.uid, {
              category: 'auction',
              color: 'gold',
              title: 'Phiên đấu giá đã kết thúc',
              message: 'Phiên [' + room.title + '] đã kết thúc. Tiền ký quỹ 15% của bạn đang được hoàn về ví.',
              link: 'live-room.html?room=' + (room.roomPin || room.roomId)
            });
          }
        }
      }
    });

    if (settleOutcome === 'SOLD' && room.sellerId && room.sellerId !== winnerUid) {
      this.addNotificationForUser(room.sellerId, {
        category: 'seller',
        color: 'green',
        title: 'Phiên đấu giá đã chốt thành công',
        message: 'Phiên [' + room.title + '] của bạn đã chốt thành công với giá ' + this.formatCurrency(finalPrice) + '.',
        link: 'dashboard.html?tab=buy-sell-history'
      });
    }

    localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(deposits));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    this.broadcast('AUCTION_SETTLED', {
      roomId: room.roomId,
      room: updated,
      outcome: settleOutcome,
      winnerUid: updated.winnerUid,
      finalPrice: updated.finalPrice
    });
    return updated;
  };

  AppCore.prototype.cancelAuction = function (roomId, reason) {
    var room = this.getRoom(roomId);
    if (!room) return null;
    if (room.status === 'ENDED' && room.settledAt && room.settleOutcome) {
      return room;
    }

    var settledAt = new Date().toISOString();
    var updated = this.updateRoom(room.roomId, {
      status: 'ENDED',
      settleOutcome: 'CANCELLED',
      cancelReason: reason || 'Phiên đấu giá đã bị hủy; toàn bộ tiền cọc được hoàn trả 100%.',
      settledAt: settledAt,
      winnerUid: '',
      winnerName: '',
      winnerPaddleId: '',
      leaderUid: '',
      leaderName: '',
      leaderPaddleId: '',
      finalPrice: 0
    });

    var deposits = this.getDeposits();
    var users = this.getUsers();
    var currUser = this.getCurrentUser();
    var self = this;

    var cancelledUids = {};
    deposits.forEach(function (dep) {
      if (matchesRoomRecord(dep, room) && dep.status === 'LOCKED') {
        dep.status = 'REFUNDED';
        var participant = users.find(function (u) { return u.uid === dep.uid; });
        if (participant) {
          participant.walletAvailable = (participant.walletAvailable || 0) + dep.amount;
          participant.walletEscrow = Math.max(0, (participant.walletEscrow || 0) - dep.amount);
          self.addTransaction({
            uid: participant.uid,
            type: 'REFUND',
            method: 'Hoàn Tiền Ký Quỹ Hủy Phiên 100%',
            amount: dep.amount,
            title: '+' + self.formatCurrency(dep.amount) + ' | HOÀN CỌC 100% DO HỦY PHIÊN #' + (room.roomPin || room.roomId),
            status: 'REFUNDED'
          });
          if (currUser && currUser.uid === participant.uid) {
            currUser.walletAvailable = participant.walletAvailable;
            currUser.walletEscrow = participant.walletEscrow;
            localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currUser));
          }
          if (!cancelledUids[participant.uid]) {
            cancelledUids[participant.uid] = true;
            self.addNotificationForUser(participant.uid, {
              category: 'system',
              color: 'red',
              title: 'Phiên đấu giá đã bị hủy',
              message: 'Phiên #LOT-' + (room.lotNumber || room.roomPin || room.roomId) + ' đã bị hủy bởi quản trị viên. Toàn bộ tiền ký quỹ đã được hoàn lại.',
              link: 'dashboard.html?tab=escrow-history'
            });
          }
        }
      }
    });
    if (room.sellerId && !cancelledUids[room.sellerId]) {
      this.addNotificationForUser(room.sellerId, {
        category: 'system',
        color: 'red',
        title: 'Phiên đấu giá đã bị hủy',
        message: 'Phiên #LOT-' + (room.lotNumber || room.roomPin || room.roomId) + ' đã bị hủy bởi quản trị viên. Toàn bộ tiền ký quỹ đã được hoàn lại.',
        link: 'dashboard.html?tab=buy-sell-history'
      });
    }

    localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(deposits));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    this.broadcast('AUCTION_CANCELLED', { roomId: room.roomId, room: updated });
    this.broadcast('AUCTION_SETTLED', {
      roomId: room.roomId,
      room: updated,
      outcome: 'CANCELLED',
      winnerUid: '',
      finalPrice: 0
    });
    return updated;
  };

  // Fast forward clock for demo testing
  AppCore.prototype.fastForward = function (roomId, seconds) {
    var room = this.getRoom(roomId);
    if (!room || room.status !== 'LIVE') return null;

    var sec = Number(seconds) || 15;
    var newEnd = new Date(Date.now() + sec * 1000).toISOString();
    var updated = this.updateRoom(room.roomId, { endTime: newEnd });
    this.broadcast('TIME_FAST_FORWARD', { roomId: room.roomId, endTime: newEnd });
    return updated;
  };

  // =========================================================================
  // USER ACCOUNTS & 1-CLICK SWITCHING
  // =========================================================================
  AppCore.prototype.getUsers = function () {
    try {
      var data = localStorage.getItem(STORAGE_KEYS.USERS);
      var users = data ? JSON.parse(data) : null;
      return Array.isArray(users) ? users : getInitialUsers();
    } catch (e) {
      return getInitialUsers();
    }
  };

  AppCore.prototype.getCurrentUser = function () {
    try {
      if (localStorage.getItem('AURELIA_LOGGED_OUT') === 'true' || localStorage.getItem('AE_AUTH_LOGGED_OUT') === 'true') {
        return null;
      }
      var data = localStorage.getItem('ae_active_session_user') || localStorage.getItem(STORAGE_KEYS.CURRENT_USER) || localStorage.getItem('AE_V3_CURRENT_USER');
      if (data && data !== 'null' && data !== 'undefined') {
        var parsed = JSON.parse(data);
        if (parsed && (parsed.uid || parsed.paddleId)) {
          var users = this.getUsers();
          return users.find(function (user) {
            return parsed.uid ? user.uid === parsed.uid : user.paddleId === parsed.paddleId;
          }) || null;
        }
      }
      // Guest mode by default when no user session exists
      return null;
    } catch (e) {
      return null;
    }
  };

  AppCore.prototype.getUser = function (uidOrPaddle) {
    return this.getUsers().find(function (user) {
      return user.uid === uidOrPaddle || user.paddleId === uidOrPaddle;
    });
  };

  AppCore.prototype.updateProfile = function (patch) {
    var user = this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để cập nhật hồ sơ.' };

    var users = this.getUsers();
    var target = users.find(function (entry) { return entry.uid === user.uid; });
    if (!target) return { success: false, message: 'Không tìm thấy tài khoản.' };

    if (patch.email !== undefined) {
      var email = patch.email.trim().toLowerCase();
      if (!email || users.some(function (entry) {
        return entry.uid !== user.uid && entry.email?.toLowerCase() === email;
      })) {
        return { success: false, message: 'Email không hợp lệ hoặc đang được dùng bởi tài khoản khác.' };
      }
      target.email = email;
    }
    if (patch.fullName !== undefined) {
      var name = patch.fullName.trim();
      if (!name) return { success: false, message: 'Vui lòng nhập họ và tên.' };
      target.fullName = name;
    }
    if (patch.address !== undefined) target.address = patch.address.trim();
    if (patch.avatar !== undefined) target.avatar = patch.avatar;

    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    } catch (error) {
      return { success: false, message: 'Trình duyệt không lưu được hồ sơ. Hãy thử dùng ảnh nhỏ hơn.' };
    }
    this.broadcast('PROFILE_UPDATED', { uid: target.uid });
    return { success: true, user: target };
  };

  AppCore.prototype.switchUser = function (uidOrPaddle) {
    if (!uidOrPaddle) return null;
    var users = this.getUsers();
    var target = users.find(function (u) {
      return u.uid === uidOrPaddle || u.paddleId === uidOrPaddle || u.email === uidOrPaddle;
    });

    if (target) {
      localStorage.removeItem('AURELIA_LOGGED_OUT');
      localStorage.removeItem('AE_AUTH_LOGGED_OUT');
      localStorage.setItem('ae_active_session_user', JSON.stringify(target));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(target));
      localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(target));
      this.broadcast('USER_SWITCHED', { user: target });
      return target;
    }
    return null;
  };

  AppCore.prototype.quickLogin = function (uidOrPaddle) {
    return this.switchUser(uidOrPaddle);
  };

  AppCore.prototype.login = function (emailOrName, password) {
    var users = this.getUsers();
    var query = String(emailOrName || '').toLowerCase().trim();
    if (!query) {
      return { success: false, message: 'Vui lòng nhập Email hoặc Mã Thẻ Đấu Giá!' };
    }

    var target = users.find(function (u) {
      var matchDirect = (u.email && u.email.toLowerCase() === query) ||
                        (u.fullName && u.fullName.toLowerCase() === query) ||
                        (u.paddleId && u.paddleId.toLowerCase() === query) ||
                        (u.mssv && String(u.mssv).toLowerCase() === query);
      if (matchDirect) return true;
      if (u.role === 'admin' || u.uid === 'usr-thang-6651' || u.paddleId === '#PD-6651') {
        if (query === 'admin' || query === 'superadmin' || query === 'phamngocthangcr7@gmail.com' || query === 'thang' || query === 'thang.pn@auctionengine.vn' || query === 'thang.pn@aurelia.ch') {
          return true;
        }
      }
      return false;
    });

    if (target) {
      if (target.password && password && target.password !== password) {
        // Cho phép 'admin' hoặc '123456' làm mật khẩu dự phòng nếu người dùng chưa đổi mật khẩu mới
        if (!(target.role === 'admin' && (password === 'admin' || password === '123456'))) {
          return { success: false, message: 'Mật khẩu không chính xác. Quý khách có thể bấm [Quên mật khẩu?] để thiết lập mã mới!' };
        }
      }
      localStorage.removeItem('AURELIA_LOGGED_OUT');
      localStorage.removeItem('AE_AUTH_LOGGED_OUT');
      localStorage.setItem('ae_active_session_user', JSON.stringify(target));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(target));
      localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(target));
      this.broadcast('USER_SWITCHED', { user: target });
      return { success: true, user: target };
    }
    return { success: false, message: 'Tài khoản không tồn tại. Vui lòng kiểm tra lại hoặc chuyển sang tab Đăng Ký!' };
  };

  AppCore.prototype.logout = function () {
    localStorage.setItem('AURELIA_LOGGED_OUT', 'true');
    localStorage.setItem('AE_AUTH_LOGGED_OUT', 'true');
    localStorage.removeItem('ae_active_session_user');
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    localStorage.removeItem('AE_V3_CURRENT_USER');
    localStorage.removeItem('AE_DB_CURRENT_USER_V2');
    localStorage.removeItem('AE_DB_CURRENT_USER');
    this.broadcast('USER_LOGGED_OUT', {});
    this.broadcast('USER_SWITCHED', { user: null });
    return true;
  };

  AppCore.prototype.register = function (fullName, email, password, initialBalance) {
    var name = String(fullName || '').trim();
    var mail = String(email || '').trim().toLowerCase();
    var pass = String(password || '').trim();

    if (!name) {
      return { success: false, message: 'Vui lòng nhập Họ và Tên của bạn!' };
    }
    if (!mail || mail.indexOf('@') === -1) {
      return { success: false, message: 'Vui lòng nhập địa chỉ email hợp lệ!' };
    }

    var users = this.getUsers();
    var exists = users.some(function(u) {
      return u.email && u.email.toLowerCase() === mail;
    });
    if (exists) {
      return { success: false, message: 'Email này đã tồn tại trên hệ thống. Vui lòng chuyển sang tab Đăng Nhập!' };
    }

    var pinNum = String(Math.floor(1000 + Math.random() * 9000));
    var initBal = Number(initialBalance);
    if (isNaN(initBal) || initBal <= 0) initBal = 1000000000; // 10 Tỷ ₫ trải nghiệm mặc định

    var newUser = {
      uid: 'usr-' + Date.now(),
      fullName: name,
      email: mail,
      password: pass || '123456',
      paddleId: '#PD-' + pinNum,
      walletAvailable: initBal,
      walletEscrow: 0,
      role: 'VIP_MEMBER',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    localStorage.removeItem('AURELIA_LOGGED_OUT');
    localStorage.removeItem('AE_AUTH_LOGGED_OUT');
    localStorage.setItem('ae_active_session_user', JSON.stringify(newUser));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(newUser));
    localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(newUser));
    this.addNotificationForUser(newUser.uid, {
      category: 'system',
      color: 'gold',
      title: 'Kích hoạt thẻ đấu giá',
      message: 'Chào mừng bạn gia nhập. Thẻ đấu giá ' + newUser.paddleId + ' đã được kích hoạt.',
      link: 'dashboard.html?tab=profile'
    });
    this.broadcast('USER_REGISTERED', { user: newUser });
    this.broadcast('USER_SWITCHED', { user: newUser });
    return { success: true, user: newUser };
  };

  AppCore.prototype.guestJoinByPin = function (pin, guestName) {
    var p = String(pin || '').trim();
    if (!p) return { success: false, message: 'Vui lòng nhập Mã PIN 6 số của phòng đấu giá!' };
    var curr = this.getCurrentUser();
    if (curr) {
      return { success: true, user: curr, pin: p };
    }
    var name = String(guestName || '').trim() || ('Nhà Sưu Tầm #' + p.slice(-3));
    var pinNum = String(Math.floor(1000 + Math.random() * 9000));
    var guestUser = {
      uid: 'usr-guest-' + Date.now(),
      fullName: name,
      email: 'guest.' + Date.now() + '@auctionengine.vn',
      password: 'guest',
      paddleId: '#PD-' + pinNum,
      walletAvailable: 10000000000, // 10 Tỷ ₫ trải nghiệm
      walletEscrow: 0,
      role: 'GUEST_BIDDER',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      createdAt: new Date().toISOString()
    };
    var users = this.getUsers();
    users.push(guestUser);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    localStorage.removeItem('AURELIA_LOGGED_OUT');
    localStorage.removeItem('AE_AUTH_LOGGED_OUT');
    localStorage.setItem('ae_active_session_user', JSON.stringify(guestUser));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(guestUser));
    localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(guestUser));
    this.broadcast('USER_SWITCHED', { user: guestUser });
    return { success: true, user: guestUser, pin: p };
  };

  // =========================================================================
  // BẢO MẬT: KHÔI PHỤC MẬT KHẨU QUA GMAIL / OTP (KHÔNG ĐỂ LỘ THÔNG TIN)
  // =========================================================================
  function maskSecureEmail(email) {
    if (!email) return '***';
    var parts = email.split('@');
    var name = parts[0];
    var domain = parts[1] || '';
    var maskedName = name.length > 2 
      ? name.charAt(0) + '***' + name.charAt(name.length - 1)
      : name.charAt(0) + '***';
    return maskedName + '@' + domain;
  }

  AppCore.prototype.requestPasswordReset = function (email) {
    var mail = String(email || '').trim().toLowerCase();
    if (!mail || mail.indexOf('@') === -1) {
      return { success: false, message: 'Vui lòng nhập địa chỉ Gmail/Email hợp lệ!' };
    }

    var users = this.getUsers();
    var user = users.find(function (u) {
      if (u.email && u.email.toLowerCase() === mail) return true;
      if (u.role === 'admin' || u.uid === 'usr-thang-6651') {
        if (mail === 'phamngocthangcr7@gmail.com' || mail.indexOf('thang.pn') > -1 || mail.indexOf('auctionengine') > -1 || mail.indexOf('aurelia') > -1 || mail.indexOf('admin') > -1) {
          return true;
        }
      }
      return false;
    });

    // Bug 10: Nếu chưa có trong danh sách thì tự động tạo tài khoản Demo cho email này để cấp mã OTP trực tiếp đặt mật khẩu mới
    if (!user) {
      var displayName = mail.split('@')[0];
      displayName = displayName.charAt(0).toUpperCase() + displayName.slice(1);
      user = {
        uid: 'usr-' + Date.now().toString(36),
        fullName: displayName,
        email: mail,
        password: 'password123',
        paddleId: '#PD-' + Math.floor(1000 + Math.random() * 9000),
        role: 'VIP_BIDDER',
        walletAvailable: 1000000000,
        walletEscrow: 0,
        createdAt: new Date().toISOString()
      };
      users.push(user);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    }

    // Sinh mã OTP 6 số bảo mật ngẫu nhiên
    var otp = String(Math.floor(100000 + Math.random() * 900000));
    var expiresAt = Date.now() + 5 * 60 * 1000; // 5 phút

    var resetData = {
      email: user.email,
      otp: otp,
      expiresAt: expiresAt,
      attempts: 0
    };

    localStorage.setItem('AE_PWD_RESET_V10', JSON.stringify(resetData));

    return {
      success: true,
      message: 'Mã xác thực OTP đã được cấp: ' + otp + '. Quý khách có thể nhập mã này trực tiếp để đổi mật khẩu mới!',
      email: user.email,
      maskedEmail: user.email,
      otp: otp
    };
  };

  AppCore.prototype.verifyAndResetPassword = function (email, otp, newPassword, confirmPassword) {
    var mail = String(email || '').trim().toLowerCase();
    var enteredOtp = String(otp || '').trim();
    var pass = String(newPassword || '').trim();
    var confirmPass = String(confirmPassword || '').trim();

    if (!mail) {
      return { success: false, message: 'Vui lòng cung cấp email tài khoản!' };
    }
    if (!enteredOtp || enteredOtp.length !== 6) {
      return { success: false, message: 'Mã OTP xác thực phải gồm đúng 6 chữ số!' };
    }
    if (!pass || pass.length < 6) {
      return { success: false, message: 'Mật khẩu mới phải có tối thiểu 6 ký tự để đảm bảo an toàn!' };
    }
    if (pass !== confirmPass) {
      return { success: false, message: 'Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại!' };
    }

    var rawReset = localStorage.getItem('AE_PWD_RESET_V10');
    if (!rawReset) {
      return { success: false, message: 'Phiên đặt lại mật khẩu không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu lại!' };
    }

    var resetData = JSON.parse(rawReset);
    if (resetData.email.toLowerCase() !== mail) {
      return { success: false, message: 'Email xác thực không khớp với phiên gửi OTP!' };
    }

    if (Date.now() > resetData.expiresAt) {
      localStorage.removeItem('AE_PWD_RESET_V10');
      return { success: false, message: 'Mã xác thực OTP đã hết hiệu lực (quá 5 phút). Vui lòng yêu cầu gửi mã mới!' };
    }

    if (resetData.otp !== enteredOtp) {
      resetData.attempts = (resetData.attempts || 0) + 1;
      if (resetData.attempts >= 5) {
        localStorage.removeItem('AE_PWD_RESET_V10');
        return { success: false, message: 'Quý khách đã nhập sai mã OTP quá 5 lần. Phiên xác thực đã bị hủy vì lý do an toàn.' };
      }
      localStorage.setItem('AE_PWD_RESET_V10', JSON.stringify(resetData));
      return { success: false, message: 'Mã OTP không chính xác. Quý khách còn ' + (5 - resetData.attempts) + ' lần thử!' };
    }

    // Mã OTP hợp lệ -> Cập nhật mật khẩu mới an toàn
    var users = this.getUsers();
    var targetIdx = users.findIndex(function (u) {
      if (u.email && u.email.toLowerCase() === mail) return true;
      if (u.role === 'admin' || u.uid === 'usr-thang-6651') {
        if (mail === 'phamngocthangcr7@gmail.com' || mail.indexOf('thang.pn') > -1 || mail.indexOf('auctionengine') > -1 || mail.indexOf('aurelia') > -1 || mail.indexOf('admin') > -1) {
          return true;
        }
      }
      return false;
    });

    if (targetIdx === -1) {
      return { success: false, message: 'Không tìm thấy thông tin tài khoản trên hệ thống.' };
    }

    users[targetIdx].password = pass;
    // Cập nhật luôn hòm thư đã xác minh để sau này đăng nhập bằng chính hòm thư này
    if (mail.indexOf('@') !== -1) {
      users[targetIdx].email = mail;
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    // Cập nhật người dùng hiện tại nếu đang đăng nhập đúng tài khoản này
    var curr = this.getCurrentUser();
    if (curr && (curr.uid === users[targetIdx].uid || (curr.email && curr.email.toLowerCase() === mail))) {
      curr.password = pass;
      if (mail.indexOf('@') !== -1) curr.email = mail;
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(curr));
    }

    // Xóa session OTP
    localStorage.removeItem('AE_PWD_RESET_V10');

    // Ghi nhật ký kiểm toán bảo mật
    if (typeof this.logAuditEvent === 'function') {
      this.logAuditEvent('AUTH_SECURITY', 'Thiết lập mật khẩu mới thành công qua xác thực Gmail ' + maskSecureEmail(mail), users[targetIdx].uid);
    }

    // Gửi thông báo xác nhận vào hệ thống
    if (typeof this.addNotification === 'function') {
      this.addNotification(
        'Đổi Mật Khẩu Thành Công',
        'Mật khẩu tài khoản ' + maskSecureEmail(mail) + ' đã được cập nhật thành công vào lúc ' + new Date().toLocaleTimeString('vi-VN') + '.',
        'success'
      );
    }

    return {
      success: true,
      message: 'Mật khẩu đã được cấp lại thành công! Quý khách có thể đăng nhập bằng mật khẩu mới ngay.'
    };
  };

  AppCore.prototype.topUpWallet = function (amount, method, customUserId) {
    var res = this.topupWallet(amount, method, customUserId);
    if (res && res.success) {
      var u = this.getCurrentUser();
      if (u) {
        u.success = true;
        return u;
      }
    }
    return res;
  };

  AppCore.prototype.registerUser = function (fullName, email) {
    var res = this.register(fullName, email, '123456', 5000000000);
    return res.user;
  };

  // =========================================================================
  // ESCROW DEPOSITS (15% CỌC)
  // =========================================================================
  AppCore.prototype.getDeposits = function (roomId) {
    try {
      var data = localStorage.getItem(STORAGE_KEYS.DEPOSITS);
      var all = data ? JSON.parse(data) : null;
      if (!Array.isArray(all)) {
        all = getInitialDeposits();
        localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(all));
      }
      if (roomId) {
        var cleanId = String(roomId).replace('room-', '');
        return all.filter(function (d) {
          return d.roomId === roomId || d.roomId === cleanId || String(d.roomId).replace('room-', '') === cleanId;
        });
      }
      return all;
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.hasUserDeposited = function (roomId, uid) {
    var user = uid ? { uid: uid } : this.getCurrentUser();
    if (!user) return false;
    var deposits = this.getDeposits(roomId);
    return deposits.some(function (d) {
      return d.uid === user.uid && d.status === 'LOCKED';
    });
  };

  AppCore.prototype.depositEscrow = function (roomId, customAmountOrUser, customUser) {
    var room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Phòng không tồn tại!' };

    var user = null;
    if (customAmountOrUser && typeof customAmountOrUser === 'object') {
      user = customAmountOrUser;
    } else if (customUser && typeof customUser === 'object') {
      user = customUser;
    } else {
      user = this.getCurrentUser();
    }
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để nộp cọc!' };

    var depositAmount = (typeof customAmountOrUser === 'number' && customAmountOrUser > 0) 
      ? customAmountOrUser 
      : (room.depositAmount || Math.round((room.startPrice || 0) * 0.15));

    if (this.hasUserDeposited(room.roomId, user.uid)) {
      return { success: true, message: 'Quý khách đã nộp cọc cho phiên này rồi.' };
    }

    var allRoomsForDep = this.getRooms();
    var existingDeposits = this.getDeposits();
    var effectiveWalletAvailable = Number(user.walletAvailable) || 0;

    if (effectiveWalletAvailable < depositAmount) {
      return {
        success: false,
        insufficientFunds: true,
        message: 'Cần tối thiểu ' + this.formatCurrency(depositAmount) + ' để ký quỹ (15%).'
      };
    }

    // Deduct available, add to escrow
    user.walletAvailable = Math.max(0, (user.walletAvailable || 0) - depositAmount);
    user.walletEscrow = (user.walletEscrow || 0) + depositAmount;

    // Record deposit
    var deposits = existingDeposits;
    var newDep = {
      id: 'dep-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      roomId: room.roomId,
      roomPin: room.roomPin,
      uid: user.uid,
      fullName: user.fullName,
      paddleId: user.paddleId,
      amount: depositAmount,
      status: 'LOCKED',
      timestamp: Date.now()
    };
    deposits.push(newDep);

    // Save users
    var users = this.getUsers();
    var idx = users.findIndex(function (u) { return u.uid === user.uid; });
    if (idx !== -1) users[idx] = user;

    localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(deposits));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    var curr = this.getCurrentUser();
    if (curr && curr.uid === user.uid) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      localStorage.setItem('ae_active_session_user', JSON.stringify(user));
      localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(user));
    }

    this.addNotificationForUser(user.uid, {
      category: 'finance',
      color: 'gold',
      title: 'Khóa tiền ký quỹ (Escrow 15%)',
      message: 'Đã tạm khóa ' + this.formatCurrency(depositAmount) + ' (15% ký quỹ) cho phiên #LOT-' + (room.lotNumber || room.roomPin || room.roomId) + '.',
      link: 'live-room.html?room=' + (room.roomPin || room.roomId)
    });

    this.broadcast('ESCROW_DEPOSITED', { roomId: room.roomId, deposit: newDep, user: user });
    return { success: true, deposit: newDep };
  };

  AppCore.prototype.submitDeposit = function (roomId, customUser) {
    return this.depositEscrow(roomId, customUser);
  };

  // =========================================================================
  // BIDDING LOGIC & ANTI-SNIPING (+30s)
  // =========================================================================
  AppCore.prototype.addBid = function (bid) {
    if (!bid || !bid.roomId) return;
    var all = this.getBids();
    if (!all.some(function (b) { return b.id === bid.id; })) {
      all.unshift(bid);
      localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(all));
      this.broadcast('NEW_BID', { roomId: bid.roomId, bid: bid });
    }
  };

  AppCore.prototype.getBids = function (roomId) {
    try {
      var data = localStorage.getItem(STORAGE_KEYS.BIDS);
      var all = data ? JSON.parse(data) : getInitialBids();
      if (!Array.isArray(all)) {
        all = getInitialBids();
        localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(all));
      }
      if (roomId) {
        var cleanId = String(roomId).replace('#', '').trim();
        return all
          .filter(function (b) {
            return b.roomId === cleanId || b.roomPin === cleanId || 
                   b.roomId === ('room-' + cleanId) || b.lotId === cleanId;
          })
          .sort(function (a, b) { return b.amount - a.amount; });
      }
      return all;
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.placeBid = function (roomId, amount, bidType, customUser) {
    var room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Phòng không tồn tại!' };

    // Unified status check
    var currentStatus = (typeof getLotStatus === 'function') ? getLotStatus(room) : room.status;
    if (currentStatus !== 'LIVE') {
      return { success: false, message: 'Phiên đấu giá chưa mở sàn hoặc đã kết thúc!' };
    }

    var user = customUser || this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để ra giá!' };

    // Host cannot bid on own item!
    if (user.uid === room.sellerId) {
      return { success: false, message: 'Chủ tài sản không được phép tự trả giá cho vật phẩm của mình!' };
    }

    // Bidder cannot outbid themselves
    if (room.leaderUid === user.uid) {
      return { success: false, message: 'Bạn đang là người dẫn đầu phiên này! Không thể tự đặt giá đè lên chính mình.' };
    }

    // Must have deposited
    if (!this.hasUserDeposited(room.roomId, user.uid)) {
      return { success: false, message: 'Quý khách cần nộp tiền cọc ký quỹ (15%) trước khi tham gia trả giá!' };
    }

    var bidAmount = Number(amount);
    var currentPrice = Number(room.currentPrice || room.startPrice || 0);
    var stepPrice = Number(room.stepPrice || 10000000);
    var minRequired = (room.leaderUid) ? (currentPrice + stepPrice) : room.startPrice;

    // Reject bids less than or equal to current price
    if (bidAmount <= currentPrice) {
      return {
        success: false,
        message: 'Mức giá đề xuất (' + this.formatCurrency(bidAmount) + ') phải cao hơn mức giá hiện tại (' + this.formatCurrency(currentPrice) + ') tối thiểu 1 bước giá (+' + this.formatCurrency(stepPrice) + ')!'
      };
    }

    // Bug 13 / Nhóm 4 + Stage 5: Chặn tuyệt đối trả giá vượt số dư khả dụng (tính cả cam kết ở các phiên khác)
    var userDepositAmount = 0;
    var deposits = this.getDeposits();
    var allRooms = this.getRooms();
    deposits.forEach(function (d) {
      if (matchesRoomRecord(d, room) && d.uid === user.uid && d.status === 'LOCKED') {
        userDepositAmount += (d.amount || 0);
      }
    });
    if (userDepositAmount === 0 && room.depositAmount) {
      userDepositAmount = room.depositAmount;
    }

    var maxAffordable = (user.walletAvailable || 0) + userDepositAmount;
    // Reserve extra leading obligations if user is currently leading in other LIVE rooms
    var otherLeadingExtra = 0;
    allRooms.forEach(function (other) {
      if (!other || other.roomId === room.roomId || other.status !== 'LIVE' || other.leaderUid !== user.uid) return;
      var otherDepAmt = 0;
      deposits.forEach(function (d) {
        if (matchesRoomRecord(d, other) && d.uid === user.uid && d.status === 'LOCKED') {
          otherDepAmt += (d.amount || 0);
        }
      });
      otherLeadingExtra += Math.max(0, (Number(other.currentPrice) || 0) - otherDepAmt);
    });
    maxAffordable = Math.max(0, maxAffordable - otherLeadingExtra);

    if (bidAmount > maxAffordable) {
      return {
        success: false,
        isOverLimit: true,
        maxAffordable: maxAffordable,
        message: 'Mức tối đa bạn có thể trả hiện tại là ' + this.formatCurrency(maxAffordable) + '.'
      };
    }

    // Reject duplicate price with existing bids
    var roomBids = this.getBids(room.roomId);
    var isDuplicate = roomBids.some(function(b) {
      return Number(b.amount) === bidAmount;
    });
    if (isDuplicate) {
      return {
        success: false,
        message: 'Mức giá ' + this.formatCurrency(bidAmount) + ' đã được người trả giá trước đó ghi nhận. Theo quy chuẩn sàn, người đặt trước được ưu tiên. Vui lòng tăng thêm tối thiểu 1 bước giá!'
      };
    }

    if (bidAmount < minRequired) {
      return {
        success: false,
        message: 'Mức giá trả tối thiểu yêu cầu cho lượt tiếp theo là: ' + this.formatCurrency(minRequired)
      };
    }

    // Anti-Sniping Check: If remaining time < 30s, add +30s
    var isAntiSnipingTriggered = false;
    var newEndTime = room.endTime;
    if (room.endTime) {
      var remainingMs = new Date(room.endTime).getTime() - Date.now();
      if (remainingMs > 0 && remainingMs < 30000) {
        newEndTime = new Date(new Date(room.endTime).getTime() + 30000).toISOString();
        isAntiSnipingTriggered = true;
      }
    }

    // Save Bid with timestamp
    var bids = this.getBids();
    var newBid = {
      id: 'bid-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      roomId: room.roomId,
      roomPin: room.roomPin,
      bidderUid: user.uid,
      bidderName: user.fullName,
      paddleId: user.paddleId,
      amount: bidAmount,
      type: bidType || 'MANUAL',
      timestamp: Date.now()
    };
    bids.unshift(newBid);
    localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(bids));

    // Update Room Leader & Price
    var prevLeaderUid = room.leaderUid || '';
    var patch = {
      currentPrice: bidAmount,
      leaderUid: user.uid,
      leaderName: user.fullName,
      leaderPaddleId: user.paddleId,
      endTime: newEndTime,
      participantsCount: Math.max((room.participantsCount || 1), roomBids.length + 1)
    };
    var updatedRoom = this.updateRoom(room.roomId, patch);
    var roomPinOrId = room.roomPin || room.roomId;

    // Nhóm 1: Thông báo Bị vượt giá (Outbid) cho người dẫn đầu trước đó (không spam chuông của người vừa tự đặt bid)
    if (prevLeaderUid && String(prevLeaderUid) !== String(user.uid)) {
      this.addNotificationForUser(prevLeaderUid, {
        category: 'auction',
        color: 'red',
        title: 'Bạn vừa bị vượt giá',
        message: 'Bạn vừa bị vượt giá tại phiên [' + room.title + ']. Giá hiện tại: ' + this.formatCurrency(bidAmount) + '.',
        link: 'live-room.html?room=' + roomPinOrId
      });
    }

    // Nhóm 3: Cập nhật cho người bán khi phiên có lượt trả giá đầu tiên
    if (roomBids.length === 0 && room.sellerId && String(room.sellerId) !== String(user.uid)) {
      this.addNotificationForUser(room.sellerId, {
        category: 'seller',
        color: 'gold',
        title: 'Phiên bán có lượt trả giá đầu tiên',
        message: 'Phiên [' + room.title + '] của bạn vừa có lượt trả giá đầu tiên với mức ' + this.formatCurrency(bidAmount) + '.',
        link: 'live-room.html?room=' + roomPinOrId
      });
    }

    this.broadcast('NEW_BID', {
      roomId: room.roomId,
      bid: newBid,
      room: updatedRoom,
      prevLeaderUid: prevLeaderUid,
      isAntiSniping: isAntiSnipingTriggered
    });

    return { success: true, bid: newBid, isAntiSniping: isAntiSnipingTriggered };
  };

  // =========================================================================
  // RESET & UTILITIES
  // =========================================================================
  AppCore.prototype.resetDemoData = function () {
    var deposits = this.getDeposits();
    var users = this.getUsers();
    var lockedByUser = {};
    deposits.forEach(function (dep) {
      if (dep && dep.uid && dep.status === 'LOCKED') {
        lockedByUser[dep.uid] = (lockedByUser[dep.uid] || 0) + (Number(dep.amount) || 0);
      }
    });

    var updatedUsers = users.map(function (u) {
      if (!u || !u.uid) return u;
      var refund = lockedByUser[u.uid] || 0;
      if (refund === 0 && !(Number(u.walletEscrow) > 0)) return u;
      return Object.assign({}, u, {
        walletAvailable: (Number(u.walletAvailable) || 0) + refund,
        walletEscrow: 0
      });
    });
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updatedUsers));

    if (localStorage.getItem(STORAGE_KEYS.CURRENT_USER)) {
      var curr = this.getCurrentUser();
      if (curr && curr.uid) {
        var refreshedCurr = updatedUsers.find(function (u) { return u.uid === curr.uid; });
        if (refreshedCurr) {
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(refreshedCurr));
        }
      }
    }

    var initialRooms = getInitialServerRooms();
    var validRoomKeys = {};
    var roomByKey = {};
    initialRooms.forEach(function (room) {
      if (room.roomId) {
        validRoomKeys[String(room.roomId)] = true;
        roomByKey[String(room.roomId)] = room;
      }
      if (room.roomPin) {
        validRoomKeys[String(room.roomPin)] = true;
        roomByKey[String(room.roomPin)] = room;
      }
    });

    updatedUsers.forEach(function (u) {
      if (!u || !u.uid) return;
      var wlKey = (STORAGE_KEYS.WATCHLIST || 'AE_WATCHLIST_V10_FINAL') + '_' + u.uid;
      try {
        var rawWl = localStorage.getItem(wlKey);
        if (!rawWl) return;
        var parsedWl = JSON.parse(rawWl);
        if (!Array.isArray(parsedWl)) return;
        var filteredWl = parsedWl.filter(function (entry) {
          return Boolean(validRoomKeys[String(entry)]);
        });
        localStorage.setItem(wlKey, JSON.stringify(filteredWl));
        filteredWl.forEach(function (entry) {
          var room = roomByKey[String(entry)];
          if (room) {
            if (!Array.isArray(room.likedBy)) room.likedBy = [];
            if (room.likedBy.indexOf(u.uid) === -1) {
              room.likedBy.push(u.uid);
              room.likesCount = (room.baseLikes || 20) + room.likedBy.length;
            }
          }
        });
      } catch (e) {}
    });

    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(initialRooms));
    localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify([]));

    this.broadcast('STORAGE_RESET', { rooms: initialRooms });
    if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function' && !sharedBrowser) {
      window.location.reload();
    }
    return { success: true, roomsCount: initialRooms.length };
  };

  AppCore.prototype.formatCurrency = function (val) {
    var num = Number(val) || 0;
    return new Intl.NumberFormat('vi-VN').format(num) + ' ₫';
  };

  AppCore.prototype.formatUSD = function (val) {
    var num = Number(val) || 0;
    return '$' + new Intl.NumberFormat('en-US').format(Math.round(num / 25000));
  };

  AppCore.prototype.getFallbackImage = function (title, category) {
    return generateFallbackSVG(title, category);
  };


  // =========================================================================
  // WATCHLIST SYSTEM (Heart button on every card across website)
  // =========================================================================
  AppCore.prototype.getWatchlist = function (customUserId) {
    try {
      var user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
      if (!user) return [];
      var userKey = (STORAGE_KEYS.WATCHLIST || 'AE_WATCHLIST_V10_FINAL') + '_' + user.uid;
      var data = localStorage.getItem(userKey);
      if (data) return JSON.parse(data);
      return [];
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.toggleWatchlist = function (idOrPin, customUserId) {
    var user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
    if (!user) {
      return { success: false, message: 'Vui lòng đăng nhập để lưu Watchlist!' };
    }

    var userKey = (STORAGE_KEYS.WATCHLIST || 'AE_WATCHLIST_V10_FINAL') + '_' + user.uid;
    var list = [];
    try {
      var data = localStorage.getItem(userKey);
      list = data ? JSON.parse(data) : [];
    } catch(e) {
      list = [];
    }

    var room = this.getRoom(idOrPin);
    var targetPin = room ? (room.roomPin || room.roomId) : String(idOrPin);
    var targetId = room ? room.roomId : String(idOrPin);

    var idx = list.indexOf(targetPin);
    if (idx === -1) idx = list.indexOf(targetId);

    var added = false;
    if (idx > -1) {
      list.splice(idx, 1);
      added = false;
    } else {
      list.push(targetPin);
      added = true;
    }
    localStorage.setItem(userKey, JSON.stringify(list));

    if (room) {
      if (!Array.isArray(room.likedBy)) room.likedBy = [];
      var uIdx = room.likedBy.indexOf(user.uid);
      if (added) {
        if (uIdx === -1) room.likedBy.push(user.uid);
      } else {
        if (uIdx > -1) room.likedBy.splice(uIdx, 1);
      }
      room.likesCount = (room.baseLikes || 20) + room.likedBy.length;
      this.updateRoom(room.roomId, { likedBy: room.likedBy, likesCount: room.likesCount });
    }

    this.broadcast('WATCHLIST_UPDATED', {
      userId: user.uid,
      list: list,
      targetId: targetId,
      roomPin: targetPin,
      added: added,
      likesCount: room ? room.likesCount : 0
    });

    // Auto sync wishlist badge in headers
    var count = list.length;
    if (typeof document !== 'undefined') {
      var badge = document.getElementById('wishlist-badge');
      if (badge) {
        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline-flex' : 'none';
      }
    }

    notifyWatchlistChange(room ? room.title : 'Phiên đấu giá', added);
    return { added: added, list: list, likesCount: room ? room.likesCount : 0 };
  };

  AppCore.prototype.isWatched = function (idOrPin) {
    var room = this.getRoom(idOrPin);
    var targetId = room ? room.roomId : String(idOrPin);
    var list = this.getWatchlist();
    return list.indexOf(targetId) > -1 || (room && list.indexOf(room.roomPin) > -1);
  };

  AppCore.prototype.getWatchedRooms = function () {
    var list = this.getWatchlist();
    var rooms = this.getRooms();
    var matched = rooms.filter(function (r) {
      return list.indexOf(r.roomId) > -1 || 
             list.indexOf(r.roomPin) > -1 || 
             list.indexOf(r.id) > -1 || 
             list.indexOf('room-' + r.lotNumber) > -1 ||
             list.indexOf(String(r.lotNumber)) > -1;
    });
    // Fallback: If watchlist had default room IDs that were filtered, ensure at least first 2 featured rooms
    if (matched.length === 0 && list.length > 0 && rooms.length > 0) {
      return rooms.slice(0, 2);
    }
    return matched;
  };

  attachNotificationMethods(AppCore, { localStorage, STORAGE_KEYS, sharedBrowser });

  // =========================================================================
  // CATEGORIES SYSTEM
  // =========================================================================
  AppCore.prototype.getCategories = function () {
    try {
      var data = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      return data ? JSON.parse(data) : getInitialCategories();
    } catch (e) {
      return getInitialCategories();
    }
  };

  AppCore.prototype.addCategory = function (cat) {
    if (!cat || !cat.name) return { success: false, message: 'Tên danh mục không được để trống' };
    var cats = this.getCategories();
    var slug = cat.slug || cat.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    cats.push({
      slug: slug,
      name: cat.name,
      count: 0,
      image: cat.image || 'assets/images/french_oil_painting.webp',
      desc: cat.desc || ''
    });
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(cats));
    this.broadcast('CATEGORIES_UPDATED', { categories: cats });
    return { success: true };
  };

  AppCore.prototype.deleteCategory = function (slug) {
    var cats = this.getCategories();
    var filtered = cats.filter(function (c) { return c.slug !== slug; });
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(filtered));
    this.broadcast('CATEGORIES_UPDATED', { categories: filtered });
    return true;
  };

  // =========================================================================
  // AUDIT LOGS & ADMIN ACTIONS
  // =========================================================================
  AppCore.prototype.getAuditLogs = function () {
    try {
      var data = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      return data ? JSON.parse(data) : getInitialAuditLogs();
    } catch (e) {
      return getInitialAuditLogs();
    }
  };

  AppCore.prototype.logAuditEvent = function (action, detail, actor) {
    var logs = this.getAuditLogs();
    var newLog = {
      id: 'log-' + Date.now(),
      timestamp: new Date().toLocaleString('vi-VN'),
      action: action,
      detail: detail,
      actor: actor || 'Admin (#AD-01)'
    };
    logs.unshift(newLog);
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs.slice(0, 100)));
    this.broadcast('AUDIT_LOG_ADDED', { log: newLog });
    return newLog;
  };

  AppCore.prototype.approveRoom = function (roomId) {
    var room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Không tìm thấy phòng' };
    var now = Date.now();
    var totalMs = (room.durationMinutes || 45) * 60000;
    var updated = this.updateRoom(room.roomId, {
      status: 'LIVE',
      adminApproved: true,
      startTime: new Date().toISOString(),
      endTime: new Date(now + totalMs).toISOString()
    });
    this.logAuditEvent('APPROVE_ROOM', 'Duyệt thành công niêm yết Phiên #' + (room.roomPin || room.roomId) + ' - ' + room.title, 'Admin (#AD-01)');
    if (room.sellerId) {
      this.addNotificationForUser(room.sellerId, {
        category: 'seller',
        color: 'green',
        title: 'Phiên của bạn đã được duyệt',
        message: 'Phiên đấu giá #' + (room.roomPin || room.roomId) + ' "' + room.title + '" đã được Admin phê chuẩn và chính thức mở sàn LIVE!',
        link: 'live-room.html?room=' + (room.roomPin || room.roomId)
      });
    }
    this.notifyWatchlistRoomLive(updated || room);
    if (window.showToast) {
      window.showToast('Phê Chuẩn Thành Công', 'Đã duyệt niêm yết phiên #' + (room.roomPin || room.roomId) + ' lên sàn chính thức.', 'success', 3000);
    }
    return { success: true, room: updated };
  };

  AppCore.prototype.rejectRoom = function (roomId, reason) {
    var room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Không tìm thấy phòng' };
    var rReason = String(reason || '').trim() || 'Hồ sơ sản phẩm chưa đạt chuẩn thẩm định Geneva Seal.';
    var updated = this.updateRoom(room.roomId, {
      status: 'REJECTED',
      rejectionReason: rReason
    });
    this.logAuditEvent('REJECT_ROOM', 'Từ chối phiên #' + (room.roomPin || room.roomId) + ' - Lý do: ' + rReason, 'Admin (#AD-01)');
    if (room.sellerId) {
      this.addNotificationForUser(room.sellerId, {
        category: 'seller',
        color: 'red',
        title: 'Hồ sơ phiên bị từ chối',
        message: 'Phiên #' + (room.roomPin || room.roomId) + ' bị từ chối: "' + rReason + '". Bạn có thể chỉnh sửa lại trong Không Gian Cá Nhân.',
        link: 'dashboard.html?tab=buy-sell-history'
      });
    }
    if (window.showToast) {
      window.showToast('Đã Từ Chối Phiên', 'Đã lưu lý do và gửi thông báo phản hồi cho người bán.', 'warning', 3000);
    }
    return { success: true, room: updated };
  };

  AppCore.prototype.toggleUserLock = function (uid) {
    var users = this.getUsers();
    var idx = users.findIndex(function (u) { return u.uid === uid; });
    if (idx === -1) return { success: false, message: 'Không tìm thấy người dùng' };
    users[idx].isLocked = !users[idx].isLocked;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    
    var curr = this.getCurrentUser();
    if (curr && curr.uid === uid) {
      curr.isLocked = users[idx].isLocked;
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(curr));
    }
    this.logAuditEvent('TOGGLE_USER_LOCK', (users[idx].isLocked ? 'Khóa tài khoản ' : 'Mở khóa tài khoản ') + users[idx].fullName + ' (' + users[idx].paddleId + ')', 'Admin (#AD-01)');
    this.broadcast('USER_UPDATED', { user: users[idx] });
    if (window.showToast) {
      window.showToast(users[idx].isLocked ? 'Đã Khóa Tài Khoản' : 'Đã Mở Khóa Tài Khoản', 'Tài khoản ' + users[idx].fullName + ' đã được ' + (users[idx].isLocked ? 'khóa' : 'mở khóa') + '.', 'info', 2500);
    }
    return { success: true, isLocked: users[idx].isLocked };
  };

  AppCore.prototype.getTransactions = function (customUserId) {
    try {
      var user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
      if (!user) return [];
      var key = (STORAGE_KEYS.TRANSACTIONS || 'AE_TRANSACTIONS_V10_FINAL') + '_' + user.uid;
      var data = localStorage.getItem(key);
      if (data) return JSON.parse(data);
      if (user.uid === 'usr-thang-6651') {
        var init = getInitialTransactions();
        localStorage.setItem(key, JSON.stringify(init));
        return init;
      }
      return [];
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.addTransaction = function (txData) {
    var uid = txData.uid;
    if (!uid) {
      var u = this.getCurrentUser();
      uid = u ? u.uid : 'usr-thang-6651';
    }
    var key = (STORAGE_KEYS.TRANSACTIONS || 'AE_TRANSACTIONS_V10_FINAL') + '_' + uid;
    var txs = [];
    try {
      var raw = localStorage.getItem(key);
      txs = raw ? JSON.parse(raw) : [];
    } catch (e) { txs = []; }

    var newTx = {
      id: 'tx-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900),
      uid: uid,
      type: txData.type || 'TRANSFER',
      method: txData.method || 'Giao dịch trực tuyến',
      amount: Number(txData.amount) || 0,
      timestamp: Date.now(),
      status: txData.status || 'SUCCESS',
      title: txData.title || 'Giao dịch ví'
    };

    txs.unshift(newTx);
    localStorage.setItem(key, JSON.stringify(txs));
    this.broadcast('TRANSACTION_ADDED', { transaction: newTx });
    return newTx;
  };

  AppCore.prototype.topupWallet = function (amount, method, customUserId) {
    return this.changeWalletBalance('TOPUP', amount, method, customUserId);
  };

  AppCore.prototype.withdrawWallet = function (amount, method, customUserId) {
    return this.changeWalletBalance('WITHDRAW', amount, method, customUserId);
  };

  AppCore.prototype.changeWalletBalance = function (type, amount, method, customUserId) {
    var amt = Number(amount);
    if (!Number.isSafeInteger(amt) || amt <= 0) {
      return { success: false, message: 'Vui lòng nhập số tiền nguyên lớn hơn 0 ₫.' };
    }

    var user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để sử dụng ví.' };

    var withdrawing = type === 'WITHDRAW';
    var balance = (Number(user.walletAvailable) || 0) + (withdrawing ? -amt : amt);
    if (balance < 0) return { success: false, message: 'Số dư khả dụng không đủ để rút tiền.' };
    if (!Number.isSafeInteger(balance)) return { success: false, message: 'Vượt quá giới hạn số dư ví.' };

    var users = this.getUsers();
    var target = users.find(function (entry) { return entry.uid === user.uid; });
    if (!target) return { success: false, message: 'Không tìm thấy ví của tài khoản.' };

    var previousUsers;
    var usersWritten = false;
    var tx;
    try {
      previousUsers = localStorage.getItem(STORAGE_KEYS.USERS);
      target.walletAvailable = balance;
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      usersWritten = true;
      tx = this.addTransaction({
        uid: user.uid,
        type: type,
        method: method || 'Ví thử nghiệm',
        amount: amt,
        title: withdrawing ? 'Rút tiền khỏi ví' : 'Nạp tiền vào ví',
        status: 'SUCCESS'
      });
    } catch (error) {
      if (usersWritten) {
        try {
          localStorage.setItem(STORAGE_KEYS.USERS, previousUsers);
        } catch (rollbackError) {
          console.error('[AppCore] Wallet rollback failed:', rollbackError);
        }
      }
      return { success: false, message: 'Trình duyệt không lưu được giao dịch. Vui lòng thử lại.' };
    }

    this.addNotificationForUser(user.uid, {
      category: 'finance',
      color: withdrawing ? 'gold' : 'green',
      title: withdrawing ? 'Rút tiền thành công' : 'Nạp tiền thành công',
      message: withdrawing
        ? ('Ví Escrow vừa trừ -' + this.formatCurrency(amt) + ' (Rút tiền thành công).')
        : ('Ví Escrow vừa cộng +' + this.formatCurrency(amt) + ' (Nạp tiền thành công).'),
      link: 'dashboard.html?tab=topup-history'
    });

    this.broadcast('WALLET_UPDATED', { uid: user.uid, walletAvailable: balance, tx: tx });
    return { success: true, balance: balance, tx: tx };
  };

  AppCore.prototype.addItemToVault = function (uid, item) {
    var targetUid = uid;
    if (!targetUid) {
      var u = this.getCurrentUser();
      targetUid = u ? u.uid : 'usr-thang-6651';
    }
    var key = (STORAGE_KEYS.VAULT || 'AE_VAULT_V10_FINAL') + '_' + targetUid;
    var items = [];
    try {
      var raw = localStorage.getItem(key);
      items = raw ? JSON.parse(raw) : [];
    } catch(e) { items = []; }
    items.unshift(item);
    localStorage.setItem(key, JSON.stringify(items));
    return item;
  };

  AppCore.prototype.getUserInventory = function (uid) {
    var curr = this.getCurrentUser();
    var targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    var key = (STORAGE_KEYS.VAULT || 'AE_VAULT_V10_FINAL') + '_' + targetUid;
    try {
      var raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
      if (targetUid === 'usr-thang-6651') {
        var initAdminVault = [
          {
            id: 'vault-192834',
            roomId: 'room-112',
            roomPin: '192834',
            title: 'Rolex Daytona Paul Newman Exotic Dial 1968 Ref. 6239',
            categoryName: 'Đồng Hồ Cơ Thụy Sĩ',
            image: 'https://images.unsplash.com/photo-1587836374828-4dbafa94cf0e?auto=format&fit=crop&w=1200&q=85',
            estimatedValue: 8500000000,
            wonAt: new Date(Date.now() - 3600000).toISOString(),
            status: 'OFFICIALLY_OWNED'
          }
        ];
        localStorage.setItem(key, JSON.stringify(initAdminVault));
        return initAdminVault;
      }
      return [];
    } catch(e) {
      return [];
    }
  };

  // =========================================================================
  // USER PERSONAL VAULT, WON LOTS & INVENTORY
  // =========================================================================
  AppCore.prototype.getUserWonLots = function (uid) {
    var curr = this.getCurrentUser();
    var targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    var targetPaddle = curr ? curr.paddleId : '#PD-6651';
    var rooms = this.getRooms();
    return rooms.filter(function (r) {
      return r.status === 'ENDED' && (r.winnerUid === targetUid || r.winnerPaddle === targetPaddle || r.leaderUid === targetUid);
    });
  };

  AppCore.prototype.getUserActiveLots = function (uid) {
    var curr = this.getCurrentUser();
    var targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    var deposits = this.getDeposits();
    var myDepositedRoomIds = deposits.filter(function (d) { return d.uid === targetUid; }).map(function (d) { return d.roomId; });
    var rooms = this.getRooms();
    return rooms.filter(function (r) {
      return (r.status === 'LIVE' || r.status === 'WAITING') && 
             (myDepositedRoomIds.indexOf(r.roomId) > -1 || myDepositedRoomIds.indexOf(r.roomPin) > -1 || r.leaderUid === targetUid);
    });
  };

  AppCore.prototype.getUserListedLots = function (uid) {
    var curr = this.getCurrentUser();
    var targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    var rooms = this.getRooms();
    return rooms.filter(function (r) {
      return r.sellerId === targetUid || r.sellerPaddleId === (curr ? curr.paddleId : '#PD-6651');
    });
  };

  AppCore.prototype.getUserInventory = function (uid) {
    // Inventory includes won lots + personal custody items
    var won = this.getUserWonLots(uid);
    var items = won.map(function (r) {
      return {
        id: 'inv-' + (r.id || r.roomId),
        lotId: r.id || r.roomId,
        title: r.title,
        categoryName: r.categoryName || 'Tài sản cao cấp',
        acquiredPrice: r.currentPrice || r.startPrice,
        certNo: (r.appraisal && r.appraisal.certNo) ? r.appraisal.certNo : 'AURELIA-VAULT-101',
        acquiredDate: r.settledAt ? new Date(r.settledAt).toLocaleDateString('vi-VN') : '',
        image: (r.images && r.images[0]) ? r.images[0] : 'assets/images/patek_nautilus_gold.webp',
        vaultLocation: 'Geneva FreePort Vault Section B'
      };
    });
    return items;
  };

  AppCore.prototype.resellLot = function (lotId) {
    var room = this.getRoom(lotId);
    if (!room) return { success: false, message: 'Không tìm thấy vật phẩm' };
    // Create new pending auction in seller studio
    var pin = String(Math.floor(100000 + Math.random() * 900000));
    var curr = this.getCurrentUser();
    var newRoom = {
      roomId: 'room-' + pin,
      id: 'lot-' + pin,
      lotNumber: pin.substring(0, 3),
      roomPin: pin,
      title: '[Tái Niêm Yết] ' + room.title,
      category: room.category,
      categoryName: room.categoryName,
      shortDesc: room.shortDesc,
      startPrice: Math.round(room.currentPrice * 1.05),
      currentPrice: Math.round(room.currentPrice * 1.05),
      stepPrice: room.stepPrice,
      depositAmount: Math.round(room.currentPrice * 1.05 * 0.15),
      status: 'PENDING_APPROVAL',
      durationMinutes: 45,
      durationSeconds: 2700,
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 2700000).toISOString(),
      featured: false,
      sellerId: curr ? curr.uid : 'usr-thang-6651',
      sellerName: curr ? curr.fullName : 'Phạm Ngọc Thắng',
      sellerPaddleId: curr ? curr.paddleId : '#PD-6651',
      images: room.images || [],
      specs: room.specs || {},
      appraisal: room.appraisal || {}
    };
    this.upsertRoom(newRoom);
    this.logAuditEvent('RESELL_LOT', 'Nhà sưu tầm tái niêm yết tài sản #' + pin + ' ' + room.title, curr ? curr.fullName : 'User');
    this.addNotification('Tái niêm yết thành công', 'Vật phẩm "' + room.title + '" đã được gửi hồ sơ duyệt niêm yết mã PIN #' + pin + '.', 'info');
    if (window.showToast) {
      window.showToast('Tái Niêm Yết Thành Công', 'Đã tạo phiên mới #' + pin + ' chờ Admin duyệt.', 'success', 3000);
    }
    return { success: true, newRoom: newRoom };
  };

  AppCore.prototype.paySettlement = function (roomId) {
    var room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Không tìm thấy phiên' };
    var user = this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập' };
    
    var remaining = (room.currentPrice || room.startPrice) - (room.depositAmount || 0);
    if (user.walletAvailable < remaining) {
      return { success: false, message: 'Số dư khả dụng không đủ để thanh toán phần còn lại!' };
    }
    
    user.walletAvailable -= remaining;
    var users = this.getUsers();
    var uIdx = users.findIndex(function (u) { return u.uid === user.uid; });
    if (uIdx > -1) users[uIdx].walletAvailable = user.walletAvailable;
    
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    
    this.updateRoom(room.roomId, { isFullyPaid: true });
    this.logAuditEvent('PAY_SETTLEMENT', 'Thanh toán hoàn tất nghĩa vụ tài chính cho phiên #' + (room.roomPin || room.roomId), user.fullName);
    this.addNotificationForUser(user.uid, {
      category: 'finance',
      color: 'green',
      title: 'Tất toán & Cấp chứng thư',
      message: 'Đã xác nhận thanh toán 100% cho [' + room.title + ']. Chứng thư sở hữu đã sẵn sàng trong Kho đồ.',
      link: 'dashboard.html?tab=vault'
    });
    
    if (window.showToast) {
      window.showToast('Thanh Toán Thành Công', 'Đã tất toán thành công nghĩa vụ trúng đấu giá!', 'success', 3000);
    }
    return { success: true, remaining: remaining };
  };

  // =========================================================================
  // EXPORT TO WINDOW (GLOBAL SINGLETON)
  // =========================================================================
  AppCore.prototype.STORAGE_KEYS = STORAGE_KEYS;
  
  AppCore.prototype.setupGlobalRoomSync = function () {
    var self = this;
    if (typeof mqtt === 'undefined' || typeof mqtt.connect !== 'function') return;

    try {
      var gClient = mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
        clientId: 'ae_g_' + Math.random().toString(16).substring(2, 8),
        clean: true,
        connectTimeout: 5000,
        reconnectPeriod: 10000
      });

      window.globalMqttClient = gClient;

      gClient.on('connect', function () {
        gClient.subscribe('aurelia/auction/global/rooms', { qos: 1 });
      });

      gClient.on('message', function (topic, message) {
        try {
          var data = JSON.parse(message.toString());
          if (!data || !data.room) return;

          if (data.type === 'NEW_GLOBAL_ROOM' || data.type === 'GLOBAL_ROOM_UPDATE') {
            var incoming = data.room;
            var rooms = self.getRooms();
            var idx = rooms.findIndex(function (r) {
              return r.roomId === incoming.roomId || r.roomPin === incoming.roomPin;
            });

            if (idx === -1) {
              rooms.unshift(incoming);
              localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
              self.notify('GLOBAL_ROOM_ADDED', incoming);
              window.dispatchEvent(new CustomEvent('aurelia:rooms-updated', { detail: incoming }));
              if (window.showToast && !data.silent) {
                window.showToast('Phiên đấu giá mới!', incoming.title + ' vừa xuất hiện (#PIN: ' + incoming.roomPin + ')', 'info', 4000);
              }
            } else {
              rooms[idx] = Object.assign(rooms[idx], incoming);
              localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
              self.notify('GLOBAL_ROOM_UPDATED', incoming);
              window.dispatchEvent(new CustomEvent('aurelia:rooms-updated', { detail: incoming }));
            }
          }
        } catch (e) {
          console.warn('[GlobalSync] message error', e);
        }
      });
    } catch (e) {
      console.warn('[GlobalSync] Init error:', e);
    }
  };

  var coreInstance = new AppCore();
  return { coreInstance, STORAGE_KEYS, getLotStatus };
}
