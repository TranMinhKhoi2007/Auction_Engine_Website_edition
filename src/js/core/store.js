/**
 * AUCTION ENGINE - CORE AUCTION STORE
 * Escrow custody, bidding + anti-sniping, rooms, accounts, watchlist, and admin actions.
 */

import { showToast, notifyWatchlistChange, matchesRoomRecord } from './utils.js';
import { formatCountdown, formatDate } from './formatters.js';
import { catalogPhoto } from './catalog-photo.js';
import {
  STORAGE_KEYS,
  getLotStatus,
  generateFallbackSVG,
  getInitialUsers,
  getBaseRooms,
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
import { validateCategoryForm, slugifyCategoryName } from '../utils/category-validation.js';
import { normalizeCategorySlug, resolveCategoryDisplayName } from './categories.js';
import { validateOptionalAppraisal } from './category-specs.js';

export function createCoreStore({ localStorage, sharedBrowser }) {
  // Safe BroadcastChannel with fallback
  let broadcastChannel = null;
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
  }

  AppCore.prototype.getLotStatus = getLotStatus;
  AppCore.prototype.getInitialServerRooms = getInitialServerRooms;

  AppCore.prototype.resetDemoStorage = function (preserveSession) {
    try {
      let seed = buildInitialSeedBundle(true);
      localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(seed.rooms));
      localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(seed.bids));
      localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(seed.deposits));

      // Reset escrow trên danh sách users (giữ lại tài khoản custom nếu user đã đăng ký)
      let initialUsers = getInitialUsers();
      let existingUsersRaw = localStorage.getItem(STORAGE_KEYS.USERS);
      let existingUsers = existingUsersRaw ? JSON.parse(existingUsersRaw) : [];
      let customUsers = Array.isArray(existingUsers)
        ? existingUsers.filter(function (u) {
            return u && !initialUsers.some(function (iu) { return iu.uid === u.uid; });
          }).map(function (u) {
            return Object.assign({}, u, { walletEscrow: 0 });
          })
        : [];
      let mergedUsers = initialUsers.concat(customUsers);
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(mergedUsers));

      if (preserveSession !== false) {
        let curr = this.getCurrentUser();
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
      let seed;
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
    let self = this;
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
    let msg = { type: type, payload: payload, senderId: Date.now() };
    if (broadcastChannel) {
      try { broadcastChannel.postMessage(msg); } catch (e) {}
    }
    this.notify(type, payload);
  };

  AppCore.prototype.subscribe = function (cb) {
    if (typeof cb === 'function') {
      this.subscribers.push(cb);
    }
    let self = this;
    return function () {
      self.subscribers = self.subscribers.filter(function (fn) { return fn !== cb; });
    };
  };

  AppCore.prototype.notify = function (type, payload) {
    for (let i = 0; i < this.subscribers.length; i++) {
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

  const baseSeedRoomMap = Object.fromEntries(
    getBaseRooms().map(function (br) {
      return [br.roomId, { specs: br.specs, category: br.category, categoryName: br.categoryName, baseLikes: br.baseLikes }];
    })
  );

  AppCore.prototype.getRooms = function () {
    try {
      let data = localStorage.getItem(STORAGE_KEYS.ROOMS);
      let parsed = data ? JSON.parse(data) : null;
      if (!Array.isArray(parsed)) {
        let initial = getInitialRooms();
        localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(initial));
        return initial;
      }
      return parsed.map(function(r) {
        const update = catalogImageUpdates[r.roomId];
        if (update && r.images?.[0] === update[0]) r.images[0] = update[1];
        const seedMeta = baseSeedRoomMap[r.roomId];
        if (seedMeta && !r.isNewCreated && !r.isResell) {
          r.specs = Object.assign({}, seedMeta.specs);
          if (seedMeta.category === 'antiques' && r.category === 'art') {
            r.category = seedMeta.category;
            r.categoryName = seedMeta.categoryName;
          }
          if (typeof r.baseLikes !== 'number' && typeof seedMeta.baseLikes === 'number') {
            r.baseLikes = seedMeta.baseLikes;
          }
        } else if (r.isNewCreated && typeof r.baseLikes !== 'number') {
          r.baseLikes = 0;
          let createdLikedCount = Array.isArray(r.likedBy) ? r.likedBy.length : 0;
          r.likesCount = createdLikedCount;
        }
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
    let clean = String(idOrPin).replace('#', '').trim().toLowerCase();
    let rooms = this.getRooms();
    return rooms.find(function (r) {
      return String(r.roomId).toLowerCase() === clean ||
             String(r.id).toLowerCase() === clean ||
             String(r.roomPin) === clean ||
             String(r.lotNumber) === clean;
    }) || null;
  };

  let _roomSeq = 0;

  AppCore.prototype.createRoom = function (data) {
    let rooms = this.getRooms();
    let currentUser = this.getCurrentUser();
    let pin = String(Math.floor(100000 + Math.random() * 900000));
    while (rooms.some(function (r) { return String(r.roomPin) === pin; })) {
      pin = String(Math.floor(100000 + Math.random() * 900000));
    }
    let startPrice = Number(data.startPrice) || 100000000;
    let stepPrice = Number(data.stepPrice) || Math.max(5000000, Math.round(startPrice * 0.05));
    let depositAmount = Math.round(startPrice * 0.15); // 15% cọc
    let totalSeconds = Number(data.durationSeconds);
    if (!totalSeconds) {
      totalSeconds = Math.round((Number(data.durationMinutes) || 15) * 60);
    }
    let duration = totalSeconds / 60;
    let uniq = Date.now() + '-' + (++_roomSeq);

    let normalizedCat = normalizeCategorySlug(data.category || 'luxury');
    let normalizedCatName = resolveCategoryDisplayName(normalizedCat, data.categoryName, this.getCategories());
    let isAdminCreator = Boolean(
      currentUser && (currentUser.isAdmin === true || currentUser.role === 'admin')
    );
    let initialStatus = isAdminCreator ? 'WAITING' : 'PENDING_APPROVAL';

    let appraisalCheck = validateOptionalAppraisal(data.appraisal || {});
    let sanitizedAppraisal = appraisalCheck.hasAny ? appraisalCheck.appraisal : {};

    let cleanImages = Array.isArray(data.images)
      ? data.images
          .map(function (img) { return typeof img === 'string' ? img.trim() : ''; })
          .filter(function (img, idx, arr) { return Boolean(img) && arr.indexOf(img) === idx; })
          .slice(0, 5)
      : [];

    let newRoom = {
      roomId: 'room-' + uniq,
      id: 'lot-' + uniq,
      lotNumber: String(rooms.length + 101),
      roomPin: pin,
      title: data.title || 'Vật phẩm đấu giá mới',
      category: normalizedCat,
      categoryName: normalizedCatName,
      shortDesc: data.shortDesc || '',
      startPrice: startPrice,
      currentPrice: startPrice,
      stepPrice: stepPrice,
      depositAmount: depositAmount,
      status: initialStatus,
      adminApproved: isAdminCreator,
      durationMinutes: duration,
      durationSeconds: totalSeconds,
      createdAt: new Date().toISOString(),
      startTime: null,   // Chưa bắt đầu
      endTime: null,     // Chưa bắt đầu
      featured: false,
      isNewCreated: true,
      baseLikes: 0,
      likedBy: [],
      likesCount: 0,
      images: cleanImages.length > 0 ? cleanImages : [generateFallbackSVG(data.title, normalizedCatName)],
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
      appraisal: sanitizedAppraisal
    };

    rooms.unshift(newRoom);
    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
    this.broadcast('ROOM_CREATED', { room: newRoom });
    return { success: true, room: newRoom };
  };

  
  AppCore.prototype.upsertRoom = function (room) {
    if (!room) return null;
    let pin = String(room.roomPin || room.roomId);
    let rooms = this.getRooms();
    let idx = rooms.findIndex(function (r) {
      return String(r.roomPin) === pin || String(r.roomId) === String(room.roomId);
    });
    if (idx !== -1) {
      for (let k in room) {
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
    let rooms = this.getRooms();
    let idx = rooms.findIndex(function (r) { return r.roomId === roomId || r.roomPin === roomId; });
    if (idx === -1) return null;

    for (let key in patch) {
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
    let target = String(roomId).replace('#', '').trim().toLowerCase();
    let rooms = this.getRooms();
    let initialLen = rooms.length;
    let deletedRoom = null;

    let filtered = rooms.filter(function (r) {
      let match = String(r.roomId).toLowerCase() === target ||
                  String(r.id || '').toLowerCase() === target ||
                  String(r.roomPin || '').toLowerCase() === target;
      if (match) deletedRoom = r;
      return !match;
    });

    if (filtered.length !== initialLen) {
      let delUsers = deletedRoom ? this.getUsers() : [];
      let delWatchers = [];
      if (deletedRoom) {
        delUsers.forEach(function (u) {
          if (!u || !u.uid) return;
          if (deletedRoom.sellerId && String(deletedRoom.sellerId) === String(u.uid)) return;
          let wlBefore = this.getWatchlist(u.uid);
          if (wlBefore.indexOf(deletedRoom.roomId) > -1 || (deletedRoom.roomPin && wlBefore.indexOf(deletedRoom.roomPin) > -1)) {
            delWatchers.push(u.uid);
          }
        }, this);
      }

      localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(filtered));
      if (deletedRoom) {
        // Purge deleted room from every user's stored watchlist
        delUsers.forEach(function (u) {
          if (u && u.uid) this.getWatchlist(u.uid);
        }, this);
        if (typeof document !== 'undefined') {
          let delBadge = document.getElementById('wishlist-badge');
          if (delBadge) {
            let remainingCount = this.getWatchlist().length;
            delBadge.textContent = remainingCount;
            delBadge.style.display = remainingCount > 0 ? 'inline-flex' : 'none';
          }
        }

        let delSellerId = deletedRoom.sellerId;
        let delNotified = {};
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
        delWatchers.forEach(function (watcherUid) {
          if (delNotified[watcherUid]) return;
          delNotified[watcherUid] = true;
          this.addNotificationForUser(watcherUid, {
            category: 'system',
            color: 'red',
            title: 'Phiên đấu giá đã bị hủy',
            message: 'Phiên #LOT-' + (deletedRoom.lotNumber || deletedRoom.roomPin || deletedRoom.roomId) + ' [' + deletedRoom.title + '] đã bị hủy bởi quản trị viên.',
            link: 'auctions.html'
          });
        }, this);
      }
      this.broadcast('ROOM_DELETED', { roomId: roomId, deletedRoom: deletedRoom });
      try {
        window.dispatchEvent(new CustomEvent('aurelia:rooms-updated', { detail: { rooms: filtered, deletedId: roomId } }));
      } catch (e) {}

      // Add audit log
      let curr = this.getCurrentUser();
      let actor = curr ? (curr.fullName + ' (' + (curr.paddleId || '#PD-6651') + ')') : 'Quản Trị Viên';
      if (typeof this.logAuditEvent === 'function') {
        this.logAuditEvent(
          'ROOM_DELETED',
          'Đã xóa vĩnh viễn phiên "' + (deletedRoom ? deletedRoom.title : roomId) + '"',
          actor,
          {
            targetTitle: deletedRoom ? deletedRoom.title : roomId,
            targetId: deletedRoom ? deletedRoom.roomId : roomId,
            targetPin: deletedRoom ? (deletedRoom.roomPin || '') : '',
            actorUid: curr ? curr.uid : ''
          }
        );
      }
      return true;
    }
    return false;
  };

  // Start Auction by Host (Khai mạc)
  AppCore.prototype.startAuction = function (roomId, durationMinutes) {
    let room = this.getRoom(roomId);
    if (!room) return null;
    if (room.status === 'PENDING_APPROVAL' || room.status === 'REJECTED' || room.status !== 'WAITING') {
      return null;
    }

    let totalMs = 0;
    if (durationMinutes) {
      totalMs = Math.round(Number(durationMinutes) * 60000);
    } else if (room.durationSeconds) {
      totalMs = room.durationSeconds * 1000;
    } else {
      let dur = Number(room.durationMinutes || 15);
      totalMs = Math.round(dur * 60000);
    }
    if (totalMs < 10000) totalMs = 60000; // minimum safeguard

    let startTime = new Date().toISOString();
    let endTime = new Date(Date.now() + totalMs).toISOString();

    let updated = this.updateRoom(room.roomId, {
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
    let room = this.getRoom(roomId);
    if (!room) return null;
    let dur = Number(durationMinutes) || 15;
    let newEndTime = new Date(Date.now() + dur * 60000).toISOString();
    let updated = this.updateRoom(room.roomId || room.id, {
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
    let room = this.getRoom(roomId);
    if (!room) return null;

    // Idempotent settlement guard: prevent double charging/refunding
    if (room.status === 'ENDED' && room.settledAt && room.settleOutcome) {
      return room;
    }

    let bids = this.getBids(room.roomId);
    let winningBid = (bids && bids.length > 0) ? bids[0] : null;
    let finalPrice = winningBid ? Number(winningBid.amount) : Number(room.currentPrice || room.startPrice || 0);
    let winnerUid = winningBid ? (winningBid.bidderUid || winningBid.uid) : (room.leaderUid || '');
    let winnerName = winningBid ? winningBid.bidderName : (room.leaderName || '');
    let winnerPaddleId = winningBid ? winningBid.paddleId : (room.leaderPaddleId || '');

    let deposits = this.getDeposits();
    let users = this.getUsers();
    let allRooms = this.getRooms();
    let currUser = this.getCurrentUser();
    let self = this;

    let settleOutcome = winnerUid ? 'SOLD' : 'NO_BIDS';
    let settledAt = new Date().toISOString();

    // Pre-check winner solvency when there is a winning bidder
    let winnerDepositRecord = winnerUid ? deposits.find(function (dep) {
      return matchesRoomRecord(dep, room) && dep.uid === winnerUid && dep.status === 'LOCKED';
    }) : null;

    let winnerCanPay = true;
    let winnerUserRecord = winnerUid ? users.find(function (u) { return u.uid === winnerUid; }) : null;

    if (winnerUid && winnerUserRecord) {
      let winnerDepositPaid = winnerDepositRecord ? (Number(winnerDepositRecord.amount) || 0) : Math.round((Number(room.startPrice) || 0) * 0.15);
      let remaining85Check = Math.max(0, finalPrice - winnerDepositPaid);
      if ((Number(winnerUserRecord.walletAvailable) || 0) < remaining85Check) {
        winnerCanPay = false;
        settleOutcome = 'PAYMENT_DEFAULT';
      }
    }

    let updated = this.updateRoom(room.roomId, {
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
          let depositPaid = Number(dep.amount) || Math.round((Number(room.startPrice) || 0) * 0.15);
          if (!winnerCanPay) {
            dep.status = 'FORFEITED';
            self.syncEscrowTransactionStatus(dep.uid, dep.id, room.roomId, 'DEDUCTED');
            if (winnerUserRecord) {
              winnerUserRecord.walletEscrow = Math.max(0, (winnerUserRecord.walletEscrow || 0) - depositPaid);
              self.addTransaction({
                uid: winnerUserRecord.uid,
                type: 'SETTLEMENT_DEFAULT',
                method: 'Tạm Thu Cọc Ký Quỹ (Không Đủ Thanh Toán)',
                amount: depositPaid,
                walletDelta: 0,
                hammerPrice: finalPrice,
                depositDeducted: depositPaid,
                roomId: room.roomId,
                roomPin: room.roomPin || '',
                roomTitle: room.title || '',
                actorRole: 'BUYER',
                depositId: dep.id || '',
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
            self.syncEscrowTransactionStatus(dep.uid, dep.id, room.roomId, 'APPLIED_TO_WIN');
            if (winnerUserRecord) {
              let remaining85 = Math.max(0, finalPrice - depositPaid);
              winnerUserRecord.walletAvailable = Math.max(0, (winnerUserRecord.walletAvailable || 0) - remaining85);
              winnerUserRecord.walletEscrow = Math.max(0, (winnerUserRecord.walletEscrow || 0) - depositPaid);
              self.addTransaction({
                uid: winnerUserRecord.uid,
                type: 'SETTLEMENT',
                method: 'Ví Escrow & Số Dư Khả Dụng',
                amount: finalPrice,
                walletDelta: -remaining85,
                hammerPrice: finalPrice,
                depositDeducted: depositPaid,
                roomId: room.roomId,
                roomPin: room.roomPin || '',
                roomTitle: room.title || '',
                actorRole: 'BUYER',
                depositId: dep.id || '',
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
          self.syncEscrowTransactionStatus(dep.uid, dep.id, room.roomId, 'COMPLETED');
          let loser = users.find(function (u) { return u.uid === dep.uid; });
          if (loser) {
            loser.walletAvailable = (loser.walletAvailable || 0) + dep.amount;
            loser.walletEscrow = Math.max(0, (loser.walletEscrow || 0) - dep.amount);
            self.addTransaction({
              uid: loser.uid,
              type: 'REFUND',
              method: 'Hoàn Tiền Ký Quỹ Escrow 100%',
              amount: dep.amount,
              walletDelta: dep.amount,
              roomId: room.roomId,
              roomPin: room.roomPin || '',
              roomTitle: room.title || '',
              actorRole: 'BUYER',
              depositId: dep.id || '',
              refundReason: 'OUTBID',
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
      // Credit seller available wallet with the exact final hammer price
      if (finalPrice > 0) {
        let sellerUserRecord = users.find(function (u) { return u.uid === room.sellerId; });
        if (sellerUserRecord) {
          sellerUserRecord.walletAvailable = (Number(sellerUserRecord.walletAvailable) || 0) + finalPrice;
          self.addTransaction({
            uid: sellerUserRecord.uid,
            type: 'SETTLEMENT_PAYOUT',
            method: 'Nhận Tiền Bán Đấu Giá Thành Công',
            amount: finalPrice,
            walletDelta: finalPrice,
            hammerPrice: finalPrice,
            roomId: room.roomId,
            roomPin: room.roomPin || '',
            roomTitle: room.title || '',
            actorRole: 'SELLER',
            title: 'Nhận tiền bán thành công phiên #' + (room.roomPin || room.roomId) + ' (' + room.title + ')',
            status: 'COMPLETED'
          });
          if (currUser && currUser.uid === sellerUserRecord.uid) {
            currUser.walletAvailable = sellerUserRecord.walletAvailable;
            localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currUser));
          }
        }
      }

      // Transfer ownership out of the reseller's vault when a resold lot sells successfully
      let isResellSale = Boolean(room.resoldFromRoomId) || /^\[Tái Niêm Yết\]/i.test(String(room.title || ''));
      if (isResellSale) {
        let roomsAfterSettle = this.getRooms();
        let normalizeBase = function (t) {
          return String(t || '').replace(/^(\[Tái Niêm Yết\]\s*)+/i, '').trim().toLowerCase();
        };
        let targetBaseTitle = normalizeBase(room.title);
        let sourceWonRoom = null;
        if (room.resoldFromRoomId) {
          sourceWonRoom = roomsAfterSettle.find(function (candidate) {
            return candidate.roomId === room.resoldFromRoomId && !candidate.resoldSoldRoomId;
          }) || null;
        }
        if (!sourceWonRoom) {
          sourceWonRoom = roomsAfterSettle.find(function (candidate) {
            return candidate.roomId !== room.roomId &&
              candidate.status === 'ENDED' &&
              candidate.settleOutcome !== 'NO_BIDS' &&
              candidate.settleOutcome !== 'PAYMENT_DEFAULT' &&
              !candidate.resoldSoldRoomId &&
              (candidate.winnerUid === room.sellerId || candidate.leaderUid === room.sellerId) &&
              normalizeBase(candidate.title) === targetBaseTitle;
          }) || null;
        }
        if (sourceWonRoom) {
          this.updateRoom(sourceWonRoom.roomId, {
            resoldSoldRoomId: room.roomId,
            resoldToUid: winnerUid,
            resoldSoldAt: settledAt
          });
          this.removeItemFromVault(room.sellerId, sourceWonRoom);
        } else {
          this.removeItemFromVault(room.sellerId, room);
        }
      }

      this.addNotificationForUser(room.sellerId, {
        category: 'seller',
        color: 'green',
        title: 'Phiên đấu giá đã chốt thành công',
        message: 'Phiên [' + room.title + '] của bạn đã chốt thành công với giá ' + this.formatCurrency(finalPrice) + '. Số tiền đã được cộng vào ví khả dụng.',
        link: 'dashboard.html?tab=wallet'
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
    let room = this.getRoom(roomId);
    if (!room) return null;
    if (room.status === 'ENDED' && room.settledAt && room.settleOutcome) {
      return room;
    }

    let settledAt = new Date().toISOString();
    let updated = this.updateRoom(room.roomId, {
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

    let deposits = this.getDeposits();
    let users = this.getUsers();
    let currUser = this.getCurrentUser();
    let self = this;

    let cancelledUids = {};
    deposits.forEach(function (dep) {
      if (matchesRoomRecord(dep, room) && dep.status === 'LOCKED') {
        dep.status = 'REFUNDED';
        self.syncEscrowTransactionStatus(dep.uid, dep.id, room.roomId, 'COMPLETED');
        let participant = users.find(function (u) { return u.uid === dep.uid; });
        if (participant) {
          participant.walletAvailable = (participant.walletAvailable || 0) + dep.amount;
          participant.walletEscrow = Math.max(0, (participant.walletEscrow || 0) - dep.amount);
          self.addTransaction({
            uid: participant.uid,
            type: 'REFUND',
            method: 'Hoàn Tiền Ký Quỹ Hủy Phiên 100%',
            amount: dep.amount,
            walletDelta: dep.amount,
            roomId: room.roomId,
            roomPin: room.roomPin || '',
            roomTitle: room.title || '',
            actorRole: 'BUYER',
            depositId: dep.id || '',
            refundReason: 'CANCELLED',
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
    let room = this.getRoom(roomId);
    if (!room || room.status !== 'LIVE') return null;

    let sec = Number(seconds) || 15;
    let newEnd = new Date(Date.now() + sec * 1000).toISOString();
    let updated = this.updateRoom(room.roomId, { endTime: newEnd });
    this.broadcast('TIME_FAST_FORWARD', { roomId: room.roomId, endTime: newEnd });
    return updated;
  };

  // =========================================================================
  // USER ACCOUNTS & 1-CLICK SWITCHING
  // =========================================================================
  AppCore.prototype.getUsers = function () {
    try {
      let data = localStorage.getItem(STORAGE_KEYS.USERS);
      let users = data ? JSON.parse(data) : null;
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
      let data = localStorage.getItem('ae_active_session_user') || localStorage.getItem(STORAGE_KEYS.CURRENT_USER) || localStorage.getItem('AE_V3_CURRENT_USER');
      if (data && data !== 'null' && data !== 'undefined') {
        let parsed = JSON.parse(data);
        if (parsed && (parsed.uid || parsed.paddleId)) {
          let users = this.getUsers();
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
    let user = this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để cập nhật hồ sơ.' };

    let users = this.getUsers();
    let target = users.find(function (entry) { return entry.uid === user.uid; });
    if (!target) return { success: false, message: 'Không tìm thấy tài khoản.' };

    if (patch.email !== undefined) {
      let email = patch.email.trim().toLowerCase();
      if (!email || users.some(function (entry) {
        return entry.uid !== user.uid && entry.email?.toLowerCase() === email;
      })) {
        return { success: false, message: 'Email không hợp lệ hoặc đang được dùng bởi tài khoản khác.' };
      }
      target.email = email;
    }
    if (patch.fullName !== undefined) {
      let name = patch.fullName.trim();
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
    let users = this.getUsers();
    let target = users.find(function (u) {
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
    let users = this.getUsers();
    let query = String(emailOrName || '').toLowerCase().trim();
    if (!query) {
      return { success: false, message: 'Vui lòng nhập Email hoặc Mã Thẻ Đấu Giá!' };
    }

    let target = users.find(function (u) {
      let matchDirect = (u.email && u.email.toLowerCase() === query) ||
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
    let name = String(fullName || '').trim();
    let mail = String(email || '').trim().toLowerCase();
    let pass = String(password || '').trim();

    if (!name) {
      return { success: false, message: 'Vui lòng nhập Họ và Tên của bạn!' };
    }
    if (!mail || mail.indexOf('@') === -1) {
      return { success: false, message: 'Vui lòng nhập địa chỉ email hợp lệ!' };
    }

    let users = this.getUsers();
    let exists = users.some(function(u) {
      return u.email && u.email.toLowerCase() === mail;
    });
    if (exists) {
      return { success: false, message: 'Email này đã tồn tại trên hệ thống. Vui lòng chuyển sang tab Đăng Nhập!' };
    }

    let pinNum = String(Math.floor(1000 + Math.random() * 9000));
    let initBal = (initialBalance === undefined || initialBalance === null || initialBalance === '')
      ? 1000000000
      : Math.max(0, Math.floor(Number(initialBalance) || 0));

    let newUser = {
      uid: 'usr-' + Date.now(),
      fullName: name,
      email: mail,
      password: pass || '123456',
      paddleId: '#PD-' + pinNum,
      walletAvailable: initBal,
      walletEscrow: 0,
      role: 'VIP_MEMBER',
      avatar: 'assets/avatars/avatar-champagne.svg',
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
    let p = String(pin || '').trim();
    if (!p) return { success: false, message: 'Vui lòng nhập Mã PIN 6 số của phòng đấu giá!' };
    let curr = this.getCurrentUser();
    if (curr) {
      return { success: true, user: curr, pin: p };
    }
    let name = String(guestName || '').trim() || ('Nhà Sưu Tầm #' + p.slice(-3));
    let pinNum = String(Math.floor(1000 + Math.random() * 9000));
    let guestUser = {
      uid: 'usr-guest-' + Date.now(),
      fullName: name,
      email: 'guest.' + Date.now() + '@auctionengine.vn',
      password: 'guest',
      paddleId: '#PD-' + pinNum,
      walletAvailable: 10000000000, // 10 Tỷ ₫ trải nghiệm
      walletEscrow: 0,
      role: 'GUEST_BIDDER',
      avatar: 'assets/avatars/avatar-sapphire.svg',
      createdAt: new Date().toISOString()
    };
    let users = this.getUsers();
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
    let parts = email.split('@');
    let name = parts[0];
    let domain = parts[1] || '';
    let maskedName = name.length > 2 
      ? name.charAt(0) + '***' + name.charAt(name.length - 1)
      : name.charAt(0) + '***';
    return maskedName + '@' + domain;
  }

  AppCore.prototype.requestPasswordReset = function (email) {
    let mail = String(email || '').trim().toLowerCase();
    if (!mail || mail.indexOf('@') === -1) {
      return { success: false, message: 'Vui lòng nhập địa chỉ Gmail/Email hợp lệ!' };
    }

    let users = this.getUsers();
    let user = users.find(function (u) {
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
      let displayName = mail.split('@')[0];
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
    let otp = String(Math.floor(100000 + Math.random() * 900000));
    let expiresAt = Date.now() + 5 * 60 * 1000; // 5 phút

    let resetData = {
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
    let mail = String(email || '').trim().toLowerCase();
    let enteredOtp = String(otp || '').trim();
    let pass = String(newPassword || '').trim();
    let confirmPass = String(confirmPassword || '').trim();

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

    let rawReset = localStorage.getItem('AE_PWD_RESET_V10');
    if (!rawReset) {
      return { success: false, message: 'Phiên đặt lại mật khẩu không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu lại!' };
    }

    let resetData = JSON.parse(rawReset);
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
    let users = this.getUsers();
    let targetIdx = users.findIndex(function (u) {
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
    let curr = this.getCurrentUser();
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
    let res = this.topupWallet(amount, method, customUserId);
    if (res && res.success) {
      let u = this.getCurrentUser();
      if (u) {
        u.success = true;
        return u;
      }
    }
    return res;
  };

  AppCore.prototype.registerUser = function (fullName, email) {
    let res = this.register(fullName, email, '123456', 5000000000);
    return res.user;
  };

  // =========================================================================
  // ESCROW DEPOSITS (15% CỌC)
  // =========================================================================
  AppCore.prototype.getDeposits = function (roomId) {
    try {
      let data = localStorage.getItem(STORAGE_KEYS.DEPOSITS);
      let all = data ? JSON.parse(data) : null;
      if (!Array.isArray(all)) {
        all = getInitialDeposits();
        localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(all));
      }
      if (roomId) {
        let cleanId = String(roomId).replace('room-', '');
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
    let user = uid ? { uid: uid } : this.getCurrentUser();
    if (!user) return false;
    let deposits = this.getDeposits(roomId);
    return deposits.some(function (d) {
      return d.uid === user.uid && d.status === 'LOCKED';
    });
  };

  AppCore.prototype.depositEscrow = function (roomId, customAmountOrUser, customUser) {
    let room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Phòng không tồn tại!' };
    if (room.status === 'PENDING_APPROVAL') {
      return { success: false, message: 'Phiên đấu giá đang chờ Quản trị viên phê duyệt, chưa mở ký quỹ.' };
    }
    if (room.status === 'REJECTED' || room.status === 'ENDED') {
      return { success: false, message: 'Phiên đấu giá này hiện không nhận ký quỹ.' };
    }

    let user = null;
    if (customAmountOrUser && typeof customAmountOrUser === 'object') {
      user = customAmountOrUser;
    } else if (customUser && typeof customUser === 'object') {
      user = customUser;
    } else {
      user = this.getCurrentUser();
    }
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để nộp cọc!' };

    let depositAmount = (typeof customAmountOrUser === 'number' && customAmountOrUser > 0) 
      ? customAmountOrUser 
      : (room.depositAmount || Math.round((room.startPrice || 0) * 0.15));

    if (this.hasUserDeposited(room.roomId, user.uid)) {
      return { success: true, message: 'Quý khách đã nộp cọc cho phiên này rồi.' };
    }

    let allRoomsForDep = this.getRooms();
    let existingDeposits = this.getDeposits();
    let effectiveWalletAvailable = Number(user.walletAvailable) || 0;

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
    let deposits = existingDeposits;
    let newDep = {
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
    let users = this.getUsers();
    let idx = users.findIndex(function (u) { return u.uid === user.uid; });
    if (idx !== -1) users[idx] = user;

    localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify(deposits));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    let curr = this.getCurrentUser();
    if (curr && curr.uid === user.uid) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
      localStorage.setItem('ae_active_session_user', JSON.stringify(user));
      localStorage.setItem('AE_V3_CURRENT_USER', JSON.stringify(user));
    }

    this.addTransaction({
      uid: user.uid,
      type: 'ESCROW_LOCK',
      method: 'Ký quỹ Escrow 15%',
      amount: depositAmount,
      walletDelta: -depositAmount,
      startPrice: Number(room.startPrice) || 0,
      roomId: room.roomId,
      roomPin: room.roomPin || '',
      roomTitle: room.title || '',
      actorRole: 'BUYER',
      depositId: newDep.id,
      title: 'Đặt cọc ký quỹ 15% phiên #' + (room.roomPin || room.roomId) + ' (' + room.title + ')',
      status: 'LOCKED'
    });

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
    let all = this.getBids();
    if (!all.some(function (b) { return b.id === bid.id; })) {
      all.unshift(bid);
      localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(all));
      this.broadcast('NEW_BID', { roomId: bid.roomId, bid: bid });
    }
  };

  AppCore.prototype.getBids = function (roomId) {
    try {
      let data = localStorage.getItem(STORAGE_KEYS.BIDS);
      let all = data ? JSON.parse(data) : getInitialBids();
      if (!Array.isArray(all)) {
        all = getInitialBids();
        localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify(all));
      }
      if (roomId) {
        let cleanId = String(roomId).replace('#', '').trim();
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
    let room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Phòng không tồn tại!' };

    // Unified status check
    let currentStatus = (typeof getLotStatus === 'function') ? getLotStatus(room) : room.status;
    if (currentStatus !== 'LIVE') {
      return { success: false, message: 'Phiên đấu giá chưa mở sàn hoặc đã kết thúc!' };
    }

    let user = customUser || this.getCurrentUser();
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

    let bidAmount = Number(amount);
    let currentPrice = Number(room.currentPrice || room.startPrice || 0);
    let stepPrice = Number(room.stepPrice || 10000000);
    let minRequired = (room.leaderUid) ? (currentPrice + stepPrice) : room.startPrice;

    // Reject bids less than or equal to current price
    if (bidAmount <= currentPrice) {
      return {
        success: false,
        message: 'Mức giá đề xuất (' + this.formatCurrency(bidAmount) + ') phải cao hơn mức giá hiện tại (' + this.formatCurrency(currentPrice) + ') tối thiểu 1 bước giá (+' + this.formatCurrency(stepPrice) + ')!'
      };
    }

    // Bug 13 / Nhóm 4 + Stage 5: Chặn tuyệt đối trả giá vượt số dư khả dụng (tính cả cam kết ở các phiên khác)
    let userDepositAmount = 0;
    let deposits = this.getDeposits();
    let allRooms = this.getRooms();
    deposits.forEach(function (d) {
      if (matchesRoomRecord(d, room) && d.uid === user.uid && d.status === 'LOCKED') {
        userDepositAmount += (d.amount || 0);
      }
    });
    if (userDepositAmount === 0 && room.depositAmount) {
      userDepositAmount = room.depositAmount;
    }

    let maxAffordable = (user.walletAvailable || 0) + userDepositAmount;
    // Reserve extra leading obligations if user is currently leading in other LIVE rooms
    let otherLeadingExtra = 0;
    allRooms.forEach(function (other) {
      if (!other || other.roomId === room.roomId || other.status !== 'LIVE' || other.leaderUid !== user.uid) return;
      let otherDepAmt = 0;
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
    let roomBids = this.getBids(room.roomId);
    let isDuplicate = roomBids.some(function(b) {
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
    let isAntiSnipingTriggered = false;
    let newEndTime = room.endTime;
    if (room.endTime) {
      let remainingMs = new Date(room.endTime).getTime() - Date.now();
      if (remainingMs > 0 && remainingMs < 30000) {
        newEndTime = new Date(new Date(room.endTime).getTime() + 30000).toISOString();
        isAntiSnipingTriggered = true;
      }
    }

    // Save Bid with timestamp
    let bids = this.getBids();
    let newBid = {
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
    let prevLeaderUid = room.leaderUid || '';
    let patch = {
      currentPrice: bidAmount,
      leaderUid: user.uid,
      leaderName: user.fullName,
      leaderPaddleId: user.paddleId,
      endTime: newEndTime,
      participantsCount: Math.max((room.participantsCount || 1), roomBids.length + 1)
    };
    let updatedRoom = this.updateRoom(room.roomId, patch);
    let roomPinOrId = room.roomPin || room.roomId;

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
    let deposits = this.getDeposits();
    let users = this.getUsers();
    let lockedByUser = {};
    deposits.forEach(function (dep) {
      if (dep && dep.uid && dep.status === 'LOCKED') {
        lockedByUser[dep.uid] = (lockedByUser[dep.uid] || 0) + (Number(dep.amount) || 0);
      }
    });

    let updatedUsers = users.map(function (u) {
      if (!u || !u.uid) return u;
      let refund = lockedByUser[u.uid] || 0;
      if (refund === 0 && !(Number(u.walletEscrow) > 0)) return u;
      return Object.assign({}, u, {
        walletAvailable: (Number(u.walletAvailable) || 0) + refund,
        walletEscrow: 0
      });
    });
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updatedUsers));

    if (localStorage.getItem(STORAGE_KEYS.CURRENT_USER)) {
      let curr = this.getCurrentUser();
      if (curr && curr.uid) {
        let refreshedCurr = updatedUsers.find(function (u) { return u.uid === curr.uid; });
        if (refreshedCurr) {
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(refreshedCurr));
        }
      }
    }

    let initialRooms = getInitialServerRooms();
    let validRoomKeys = {};
    let roomByKey = {};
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
      let wlKey = (STORAGE_KEYS.WATCHLIST || 'AE_WATCHLIST_V10_FINAL') + '_' + u.uid;
      try {
        let rawWl = localStorage.getItem(wlKey);
        if (rawWl) {
          let parsedWl = JSON.parse(rawWl);
          if (Array.isArray(parsedWl)) {
            let seenResetIds = {};
            let filteredWl = [];
            parsedWl.forEach(function (entry) {
              let room = roomByKey[String(entry)];
              if (!room) return;
              if (room.sellerId && String(room.sellerId) === String(u.uid)) return;
              if (seenResetIds[room.roomId]) return;
              seenResetIds[room.roomId] = true;
              filteredWl.push(room.roomPin || room.roomId);
            });
            localStorage.setItem(wlKey, JSON.stringify(filteredWl));
            filteredWl.forEach(function (entry) {
              let room = roomByKey[String(entry)];
              if (room) {
                if (!Array.isArray(room.likedBy)) room.likedBy = [];
                if (room.likedBy.indexOf(u.uid) === -1) {
                  room.likedBy.push(u.uid);
                  let resetBaseLikes = (typeof room.baseLikes === 'number' && !isNaN(room.baseLikes)) ? room.baseLikes : 0;
                  room.likesCount = resetBaseLikes + room.likedBy.length;
                }
              }
            });
          }
        }
      } catch (e) {}

      // Cách A: Clear 100% of transaction history, won vault items, and notifications
      // so the ledger, dashboard, vault, and notifications stay completely in sync with reset rooms.
      let txKey = (STORAGE_KEYS.TRANSACTIONS || 'AE_TRANSACTIONS_V10_FINAL') + '_' + u.uid;
      try {
        localStorage.setItem(txKey, JSON.stringify([]));
      } catch (e) {}

      let vaultKey = (STORAGE_KEYS.VAULT || 'AE_VAULT_V10_FINAL') + '_' + u.uid;
      try {
        localStorage.setItem(vaultKey, JSON.stringify([]));
      } catch (e) {}

      let notifKey = (STORAGE_KEYS.NOTIFICATIONS || 'AE_NOTIFICATIONS_V10_FINAL') + '_' + u.uid;
      try {
        localStorage.setItem(notifKey, JSON.stringify([]));
      } catch (e) {}
    });

    localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(initialRooms));
    localStorage.setItem(STORAGE_KEYS.BIDS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.DEPOSITS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));

    this.broadcast('STORAGE_RESET', { rooms: initialRooms });
    if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function' && !sharedBrowser) {
      window.location.reload();
    }
    return { success: true, roomsCount: initialRooms.length };
  };

  AppCore.prototype.formatCurrency = function (val) {
    let num = Number(val) || 0;
    return new Intl.NumberFormat('vi-VN').format(num) + ' ₫';
  };

  AppCore.prototype.formatUSD = function (val) {
    let num = Number(val) || 0;
    return '$' + new Intl.NumberFormat('en-US').format(Math.round(num / 25000));
  };

  AppCore.prototype.getFallbackImage = function (title, category) {
    return generateFallbackSVG(title, category);
  };


  // =========================================================================
  // WATCHLIST SYSTEM (Heart button on every card across website)
  // =========================================================================
  function findRoomForWatchEntry(rooms, entry) {
    let str = String(entry || '').trim();
    if (!str) return null;
    for (let i = 0; i < rooms.length; i++) {
      let r = rooms[i];
      if (!r) continue;
      if (
        String(r.roomId) === str ||
        (r.roomPin && String(r.roomPin) === str) ||
        (r.id && String(r.id) === str) ||
        (r.lotNumber !== undefined && ('room-' + r.lotNumber === str || String(r.lotNumber) === str))
      ) {
        return r;
      }
    }
    return null;
  }

  function sanitizeWatchlistEntries(rawList, user, rooms) {
    if (!Array.isArray(rawList) || !user) return [];
    let seenRoomIds = {};
    let cleaned = [];
    for (let i = 0; i < rawList.length; i++) {
      let room = findRoomForWatchEntry(rooms, rawList[i]);
      if (!room) continue;
      if (room.sellerId && String(room.sellerId) === String(user.uid)) continue;
      if (seenRoomIds[room.roomId]) continue;
      seenRoomIds[room.roomId] = true;
      cleaned.push(room.roomPin || room.roomId);
    }
    return cleaned;
  }

  AppCore.prototype.getWatchlist = function (customUserId) {
    try {
      let user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
      if (!user) return [];
      let userKey = (STORAGE_KEYS.WATCHLIST || 'AE_WATCHLIST_V10_FINAL') + '_' + user.uid;
      let data = localStorage.getItem(userKey);
      if (!data) return [];
      let parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) return [];
      let cleaned = sanitizeWatchlistEntries(parsed, user, this.getRooms());
      let cleanedJson = JSON.stringify(cleaned);
      if (cleanedJson !== data) {
        localStorage.setItem(userKey, cleanedJson);
      }
      return cleaned;
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.toggleWatchlist = function (idOrPin, customUserId) {
    let user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
    if (!user) {
      return { success: false, message: 'Vui lòng đăng nhập để lưu Watchlist!' };
    }

    let userKey = (STORAGE_KEYS.WATCHLIST || 'AE_WATCHLIST_V10_FINAL') + '_' + user.uid;
    let list = this.getWatchlist(user.uid).slice();

    let room = this.getRoom(idOrPin);
    if (room && room.sellerId && String(room.sellerId) === String(user.uid)) {
      if (typeof window !== 'undefined' && typeof window.showToast === 'function' && !sharedBrowser) {
        window.showToast('Không thể theo dõi', 'Bạn không thể tự theo dõi phiên đấu giá do chính mình tạo.', 'warning', 3500);
      }
      return { success: false, message: 'Bạn không thể tự theo dõi phiên đấu giá do chính mình tạo.' };
    }
    let targetPin = room ? (room.roomPin || room.roomId) : String(idOrPin);
    let targetId = room ? room.roomId : String(idOrPin);

    let idx = list.indexOf(targetPin);
    if (idx === -1) idx = list.indexOf(targetId);

    let added = false;
    if (idx > -1) {
      list = list.filter(function (entry) {
        return entry !== targetPin && entry !== targetId && (!room || entry !== room.id);
      });
      added = false;
    } else if (room) {
      list.push(targetPin);
      added = true;
    }
    localStorage.setItem(userKey, JSON.stringify(list));

    if (room) {
      if (!Array.isArray(room.likedBy)) room.likedBy = [];
      let uIdx = room.likedBy.indexOf(user.uid);
      if (added) {
        if (uIdx === -1) room.likedBy.push(user.uid);
      } else {
        if (uIdx > -1) room.likedBy.splice(uIdx, 1);
      }
      let resolvedBaseLikes = (typeof room.baseLikes === 'number' && !isNaN(room.baseLikes)) ? room.baseLikes : 0;
      room.likesCount = resolvedBaseLikes + room.likedBy.length;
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
    let count = list.length;
    if (typeof document !== 'undefined') {
      let badge = document.getElementById('wishlist-badge');
      if (badge) {
        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline-flex' : 'none';
      }
    }

    notifyWatchlistChange(room ? room.title : 'Phiên đấu giá', added);
    return { added: added, list: list, likesCount: room ? room.likesCount : 0 };
  };

  AppCore.prototype.isWatched = function (idOrPin) {
    let user = this.getCurrentUser();
    let room = this.getRoom(idOrPin);
    if (user && room && room.sellerId && String(room.sellerId) === String(user.uid)) {
      return false;
    }
    let targetId = room ? room.roomId : String(idOrPin);
    let list = this.getWatchlist();
    return list.indexOf(targetId) > -1 ||
      list.indexOf(String(idOrPin)) > -1 ||
      Boolean(room && (list.indexOf(room.roomPin) > -1 || list.indexOf(room.id) > -1));
  };

  AppCore.prototype.isInWatchlist = AppCore.prototype.isWatched;

  AppCore.prototype.getWatchedRooms = function () {
    let user = this.getCurrentUser();
    let list = this.getWatchlist();
    let rooms = this.getRooms();
    return rooms.filter(function (r) {
      if (user && r.sellerId && String(r.sellerId) === String(user.uid)) return false;
      return list.indexOf(r.roomId) > -1 || 
             list.indexOf(r.roomPin) > -1 || 
             list.indexOf(r.id) > -1 || 
             list.indexOf('room-' + r.lotNumber) > -1 ||
             list.indexOf(String(r.lotNumber)) > -1;
    });
  };

  attachNotificationMethods(AppCore, { localStorage, STORAGE_KEYS, sharedBrowser });

  // =========================================================================
  // CATEGORIES SYSTEM
  // =========================================================================
  AppCore.prototype.getCategories = function () {
    try {
      let data = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      return data ? JSON.parse(data) : getInitialCategories();
    } catch (e) {
      return getInitialCategories();
    }
  };

  AppCore.prototype.addCategory = function (cat) {
    if (!cat || typeof cat !== 'object') {
      return { success: false, message: 'Dữ liệu danh mục không hợp lệ.' };
    }
    let cats = this.getCategories();
    let candidateSlug = cat.slug !== undefined ? cat.slug : slugifyCategoryName(cat.name);
    let validation = validateCategoryForm(
      { name: cat.name, slug: candidateSlug, desc: cat.desc },
      cats
    );
    if (!validation.valid) {
      return { success: false, message: validation.firstError, errors: validation.errors };
    }
    let newCategory = {
      slug: validation.data.slug,
      name: validation.data.name,
      count: 0,
      image: cat.image || 'assets/images/french_oil_painting.webp',
      desc: validation.data.desc
    };
    cats.push(newCategory);
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(cats));
    this.broadcast('CATEGORIES_UPDATED', { categories: cats });
    return { success: true, category: newCategory };
  };

  AppCore.prototype.deleteCategory = function (slug) {
    let cats = this.getCategories();
    let filtered = cats.filter(function (c) { return c.slug !== slug; });
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(filtered));
    this.broadcast('CATEGORIES_UPDATED', { categories: filtered });
    return true;
  };

  // =========================================================================
  // AUDIT LOGS & ADMIN ACTIONS
  // =========================================================================
  AppCore.prototype.getAuditLogs = function () {
    try {
      let data = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      return data ? JSON.parse(data) : getInitialAuditLogs();
    } catch (e) {
      return getInitialAuditLogs();
    }
  };

  AppCore.prototype.logAuditEvent = function (action, detail, actor, meta) {
    let logs = this.getAuditLogs();
    let extra = meta && typeof meta === 'object' ? meta : {};
    let nowMs = typeof extra.createdAt === 'number' ? extra.createdAt : Date.now();
    let newLog = {
      id: 'log-' + nowMs + '-' + Math.floor(100 + Math.random() * 900),
      timestamp: new Date(nowMs).toLocaleString('vi-VN'),
      createdAt: nowMs,
      action: action,
      detail: detail,
      actor: actor || 'Admin (#AD-01)',
      actorUid: extra.actorUid || '',
      targetTitle: extra.targetTitle || '',
      targetId: extra.targetId || '',
      targetPin: extra.targetPin || '',
      targetPaddleId: extra.targetPaddleId || '',
      reason: extra.reason || '',
      amount: Number(extra.amount) || 0,
      isTechnical: Boolean(extra.isTechnical)
    };
    logs.unshift(newLog);
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs.slice(0, 300)));
    this.broadcast('AUDIT_LOG_ADDED', { log: newLog });
    return newLog;
  };

  AppCore.prototype.approveRoom = function (roomId) {
    let room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Không tìm thấy phòng' };
    if (room.status !== 'PENDING_APPROVAL' && room.status !== 'REJECTED') {
      return { success: false, message: 'Phiên này không ở trạng thái chờ phê duyệt.' };
    }
    let updated = this.updateRoom(room.roomId, {
      status: 'WAITING',
      adminApproved: true,
      startTime: null,
      endTime: null,
      rejectionReason: '',
      violationStatus: 'RESOLVED'
    });
    let actorUser = this.getCurrentUser();
    let actorName = actorUser ? actorUser.fullName : 'Quản trị viên';
    this.logAuditEvent('APPROVE_ROOM', 'đã duyệt phiên "' + room.title + '"', actorName, {
      targetTitle: room.title,
      targetId: room.roomId,
      targetPin: room.roomPin || '',
      actorUid: actorUser ? actorUser.uid : ''
    });
    if (room.sellerId) {
      this.addNotificationForUser(room.sellerId, {
        category: 'seller',
        color: 'green',
        title: 'Phiên của bạn đã được duyệt',
        message: 'Phiên đấu giá #' + (room.roomPin || room.roomId) + ' "' + room.title + '" đã được Admin phê duyệt sang phòng chờ. Bạn có thể bấm Bắt đầu phiên bất cứ lúc nào!',
        link: 'live-room.html?room=' + (room.roomPin || room.roomId)
      });
    }
    if (window.showToast) {
      window.showToast('Phê Duyệt Thành Công', 'Đã duyệt phiên #' + (room.roomPin || room.roomId) + ' sang trạng thái Chờ mở.', 'success', 3000);
    }
    return { success: true, room: updated };
  };

  AppCore.prototype.rejectRoom = function (roomId, reason) {
    let room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Không tìm thấy phòng' };
    let rReason = String(reason || '').trim() || 'Hồ sơ sản phẩm chưa đạt chuẩn thẩm định Geneva Seal.';
    let updated = this.updateRoom(room.roomId, {
      status: 'REJECTED',
      rejectionReason: rReason,
      violationStatus: 'UNRESOLVED'
    });
    let actorUser = this.getCurrentUser();
    let actorName = actorUser ? actorUser.fullName : 'Quản trị viên';
    this.logAuditEvent('REJECT_ROOM', 'đã từ chối phiên "' + room.title + '" (' + rReason + ')', actorName, {
      targetTitle: room.title,
      targetId: room.roomId,
      targetPin: room.roomPin || '',
      actorUid: actorUser ? actorUser.uid : ''
    });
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

  AppCore.prototype.toggleUserLock = function (uid, reason) {
    let users = this.getUsers();
    let idx = users.findIndex(function (u) { return u.uid === uid; });
    if (idx === -1) return { success: false, message: 'Không tìm thấy người dùng' };

    let curr = this.getCurrentUser();
    if ((curr && curr.uid === uid) || users[idx].isAdmin === true || users[idx].role === 'admin') {
      return { success: false, message: 'Không thể khóa tài khoản quản trị viên hoặc chính mình.' };
    }

    let cleanReason = String(reason || '').trim();
    users[idx].isLocked = !users[idx].isLocked;
    if (users[idx].isLocked) {
      users[idx].lockReason = cleanReason || 'Vi phạm quy chế sàn đấu giá';
      users[idx].lockedAt = new Date().toISOString();
    } else {
      users[idx].lockReason = '';
      users[idx].unlockedAt = new Date().toISOString();
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));

    let lockActor = curr ? curr.fullName : 'Quản trị viên';
    let detailBase = (users[idx].isLocked ? 'đã khóa tài khoản "' : 'đã mở khóa tài khoản "') + users[idx].fullName + '"';
    let detailWithReason = cleanReason ? (detailBase + ' (' + cleanReason + ')') : detailBase;
    this.logAuditEvent('TOGGLE_USER_LOCK', detailWithReason, lockActor, {
      targetTitle: users[idx].fullName,
      targetId: users[idx].uid,
      targetPaddleId: users[idx].paddleId || '',
      reason: cleanReason,
      actorUid: curr ? curr.uid : ''
    });
    this.broadcast('USER_UPDATED', { user: users[idx] });
    if (window.showToast) {
      window.showToast(
        users[idx].isLocked ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản',
        'Tài khoản ' + users[idx].fullName + ' đã được ' + (users[idx].isLocked ? 'khóa' : 'mở khóa') + (cleanReason ? ' — Lý do: ' + cleanReason : '.'),
        'info',
        3000
      );
    }
    return { success: true, isLocked: users[idx].isLocked, reason: cleanReason };
  };

  AppCore.prototype.getTransactions = function (customUserId) {
    try {
      let user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
      if (!user) return [];
      let key = (STORAGE_KEYS.TRANSACTIONS || 'AE_TRANSACTIONS_V10_FINAL') + '_' + user.uid;
      let data = localStorage.getItem(key);
      if (data) return JSON.parse(data);
      if (user.uid === 'usr-thang-6651') {
        let init = getInitialTransactions();
        localStorage.setItem(key, JSON.stringify(init));
        return init;
      }
      return [];
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.addTransaction = function (txData) {
    let uid = txData.uid;
    if (!uid) {
      let u = this.getCurrentUser();
      uid = u ? u.uid : 'usr-thang-6651';
    }
    let key = (STORAGE_KEYS.TRANSACTIONS || 'AE_TRANSACTIONS_V10_FINAL') + '_' + uid;
    let txs = [];
    try {
      let raw = localStorage.getItem(key);
      txs = raw ? JSON.parse(raw) : [];
    } catch (e) { txs = []; }

    let newTx = {
      id: 'tx-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900),
      uid: uid,
      type: txData.type || 'TRANSFER',
      method: txData.method || 'Giao dịch trực tuyến',
      amount: Number(txData.amount) || 0,
      timestamp: Date.now(),
      status: txData.status || 'SUCCESS',
      title: txData.title || 'Giao dịch ví'
    };
    if (txData.roomId) newTx.roomId = txData.roomId;
    if (txData.roomPin) newTx.roomPin = txData.roomPin;
    if (txData.roomTitle) newTx.roomTitle = txData.roomTitle;
    if (txData.hammerPrice !== undefined) newTx.hammerPrice = Number(txData.hammerPrice) || 0;
    if (txData.depositDeducted !== undefined) newTx.depositDeducted = Number(txData.depositDeducted) || 0;
    if (txData.startPrice !== undefined) newTx.startPrice = Number(txData.startPrice) || 0;
    if (txData.walletDelta !== undefined) newTx.walletDelta = Number(txData.walletDelta) || 0;
    if (txData.actorRole) newTx.actorRole = txData.actorRole;
    if (txData.depositId) newTx.depositId = txData.depositId;
    if (txData.refundReason) newTx.refundReason = txData.refundReason;

    txs.unshift(newTx);
    localStorage.setItem(key, JSON.stringify(txs));
    this.broadcast('TRANSACTION_ADDED', { transaction: newTx });
    return newTx;
  };

  AppCore.prototype.syncEscrowTransactionStatus = function (uid, depositId, roomId, nextStatus) {
    if (!uid) return;
    let key = (STORAGE_KEYS.TRANSACTIONS || 'AE_TRANSACTIONS_V10_FINAL') + '_' + uid;
    try {
      let raw = localStorage.getItem(key);
      if (!raw) return;
      let txs = JSON.parse(raw);
      if (!Array.isArray(txs)) return;
      let changed = false;
      for (let i = 0; i < txs.length; i++) {
        let tx = txs[i];
        if (!tx || tx.type !== 'ESCROW_LOCK') continue;
        let matches = (depositId && tx.depositId === depositId) ||
          (!tx.depositId && roomId && tx.roomId === roomId && tx.status === 'LOCKED');
        if (matches && tx.status !== nextStatus) {
          tx.status = nextStatus;
          changed = true;
          break;
        }
      }
      if (changed) {
        localStorage.setItem(key, JSON.stringify(txs));
      }
    } catch (e) {}
  };

  AppCore.prototype.topupWallet = function (amount, method, customUserId) {
    return this.changeWalletBalance('TOPUP', amount, method, customUserId);
  };

  AppCore.prototype.changeWalletBalance = function (type, amount, method, customUserId) {
    let amt = Number(amount);
    if (!Number.isSafeInteger(amt) || amt <= 0) {
      return { success: false, message: 'Vui lòng nhập số tiền nguyên lớn hơn 0 ₫.' };
    }

    let user = customUserId ? this.getUser(customUserId) : this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập để sử dụng ví.' };

    let withdrawing = type === 'WITHDRAW';
    let balance = (Number(user.walletAvailable) || 0) + (withdrawing ? -amt : amt);
    if (balance < 0) return { success: false, message: 'Số dư khả dụng không đủ để rút tiền.' };
    if (!Number.isSafeInteger(balance)) return { success: false, message: 'Vượt quá giới hạn số dư ví.' };

    let users = this.getUsers();
    let target = users.find(function (entry) { return entry.uid === user.uid; });
    if (!target) return { success: false, message: 'Không tìm thấy ví của tài khoản.' };

    let previousUsers;
    let usersWritten = false;
    let tx;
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
        walletDelta: withdrawing ? -amt : amt,
        actorRole: 'MEMBER',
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
    let targetUid = uid;
    if (!targetUid) {
      let u = this.getCurrentUser();
      targetUid = u ? u.uid : 'usr-thang-6651';
    }
    let key = (STORAGE_KEYS.VAULT || 'AE_VAULT_V10_FINAL') + '_' + targetUid;
    let items = [];
    try {
      let raw = localStorage.getItem(key);
      items = raw ? JSON.parse(raw) : [];
    } catch(e) { items = []; }
    items.unshift(item);
    localStorage.setItem(key, JSON.stringify(items));
    return item;
  };

  AppCore.prototype.removeItemFromVault = function (uid, roomOrId) {
    let targetUid = uid;
    if (!targetUid) {
      let u = this.getCurrentUser();
      targetUid = u ? u.uid : 'usr-thang-6651';
    }
    let key = (STORAGE_KEYS.VAULT || 'AE_VAULT_V10_FINAL') + '_' + targetUid;
    let items = [];
    try {
      let raw = localStorage.getItem(key);
      items = raw ? JSON.parse(raw) : [];
    } catch (e) { items = []; }
    if (!Array.isArray(items) || !items.length) return false;

    let matchRoomId = typeof roomOrId === 'string' ? roomOrId : (roomOrId && (roomOrId.roomId || roomOrId.id));
    let matchPin = typeof roomOrId === 'object' && roomOrId ? roomOrId.roomPin : null;
    let matchBaseTitle = typeof roomOrId === 'object' && roomOrId && roomOrId.title
      ? String(roomOrId.title).replace(/^(\[Tái Niêm Yết\]\s*)+/i, '').trim().toLowerCase()
      : '';

    let removed = false;
    let nextItems = items.filter(function (entry) {
      if (removed) return true;
      let sameId = matchRoomId && (entry.roomId === matchRoomId || entry.lotId === matchRoomId || entry.id === 'vault-' + matchRoomId);
      let samePin = matchPin && (entry.roomPin === matchPin || entry.id === 'vault-' + matchPin);
      let sameTitle = !matchRoomId && matchBaseTitle &&
        String(entry.title || '').replace(/^(\[Tái Niêm Yết\]\s*)+/i, '').trim().toLowerCase() === matchBaseTitle;
      if (sameId || samePin || sameTitle) {
        removed = true;
        return false;
      }
      return true;
    });
    if (removed) {
      localStorage.setItem(key, JSON.stringify(nextItems));
    }
    return removed;
  };

  // =========================================================================
  // USER PERSONAL VAULT, WON LOTS & INVENTORY
  // =========================================================================
  AppCore.prototype.getUserWonLots = function (uid) {
    let curr = this.getCurrentUser();
    let targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    let targetPaddle = curr ? curr.paddleId : '#PD-6651';
    let rooms = this.getRooms();
    return rooms.filter(function (r) {
      return r.status === 'ENDED' &&
        r.settleOutcome !== 'NO_BIDS' &&
        r.settleOutcome !== 'PAYMENT_DEFAULT' &&
        (r.winnerUid === targetUid || r.winnerPaddle === targetPaddle || r.leaderUid === targetUid);
    });
  };

  AppCore.prototype.getUserActiveLots = function (uid) {
    let curr = this.getCurrentUser();
    let targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    let deposits = this.getDeposits();
    let myDepositedRoomIds = deposits.filter(function (d) { return d.uid === targetUid; }).map(function (d) { return d.roomId; });
    let rooms = this.getRooms();
    return rooms.filter(function (r) {
      return (r.status === 'LIVE' || r.status === 'WAITING') && 
             (myDepositedRoomIds.indexOf(r.roomId) > -1 || myDepositedRoomIds.indexOf(r.roomPin) > -1 || r.leaderUid === targetUid);
    });
  };

  AppCore.prototype.getUserListedLots = function (uid) {
    let curr = this.getCurrentUser();
    let targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    let rooms = this.getRooms();
    return rooms.filter(function (r) {
      return r.sellerId === targetUid || r.sellerPaddleId === (curr ? curr.paddleId : '#PD-6651');
    });
  };

  AppCore.prototype.getUserInventory = function (uid) {
    // Inventory mirrors currently owned settled won lots (excluding items successfully resold to another buyer)
    let curr = this.getCurrentUser();
    let targetUid = uid || (curr ? curr.uid : 'usr-thang-6651');
    let allRooms = this.getRooms();
    let won = this.getUserWonLots(targetUid);
    let normalizeBase = function (t) {
      return String(t || '').replace(/^(\[Tái Niêm Yết\]\s*)+/i, '').trim().toLowerCase();
    };
    let parseTs = function (v) {
      let ts = Date.parse(v || '');
      return Number.isFinite(ts) ? ts : 0;
    };

    let soldResellsByOwner = allRooms.filter(function (sr) {
      return sr &&
        sr.status === 'ENDED' &&
        sr.settleOutcome === 'SOLD' &&
        sr.sellerId === targetUid &&
        sr.winnerUid &&
        sr.winnerUid !== targetUid &&
        (Boolean(sr.resoldFromRoomId) || /^\[Tái Niêm Yết\]/i.test(String(sr.title || '')));
    });

    let explicitlySoldRoomIds = {};
    let legacySoldBuckets = {};
    soldResellsByOwner.forEach(function (sr) {
      if (sr.resoldFromRoomId) {
        explicitlySoldRoomIds[sr.resoldFromRoomId] = true;
      } else {
        let base = normalizeBase(sr.title);
        if (!legacySoldBuckets[base]) legacySoldBuckets[base] = [];
        legacySoldBuckets[base].push(parseTs(sr.settledAt || sr.createdAt));
      }
    });

    // Sort oldest-first when matching legacy sold resells 1-to-1 so earlier won lots are consumed first
    let owned = won.filter(function (r) {
      if (r.resoldSoldRoomId || explicitlySoldRoomIds[r.roomId]) return false;
      let base = normalizeBase(r.title);
      let bucket = legacySoldBuckets[base];
      if (bucket && bucket.length > 0) {
        let wonTs = parseTs(r.settledAt || r.endTime);
        let matchIdx = bucket.findIndex(function (soldTs) { return !wonTs || !soldTs || soldTs >= wonTs; });
        if (matchIdx !== -1) {
          bucket.splice(matchIdx, 1);
          return false;
        }
      }
      return true;
    });

    return owned.map(function (r) {
      let winningPrice = Number(r.finalPrice || r.currentPrice || r.startPrice || 0);
      let activeResell = findActiveResellInList(allRooms, r);
      return {
        id: 'inv-' + (r.id || r.roomId),
        lotId: r.id || r.roomId,
        roomId: r.roomId,
        roomPin: r.roomPin,
        title: r.title,
        category: r.category,
        categoryName: r.categoryName || 'Tài sản cao cấp',
        acquiredPrice: winningPrice,
        estimatedValue: winningPrice,
        stepPrice: Number(r.stepPrice) || Math.max(10000, Math.round(winningPrice * 0.05)),
        durationSeconds: (Number(r.durationSeconds) >= 60) ? Number(r.durationSeconds) : (Math.max(1, Number(r.durationMinutes) || 45) * 60),
        certNo: (r.appraisal && r.appraisal.certNo) ? r.appraisal.certNo : 'AURELIA-VAULT-101',
        acquiredDate: r.settledAt ? new Date(r.settledAt).toLocaleDateString('vi-VN') : '',
        image: (r.images && r.images[0]) ? r.images[0] : 'assets/images/patek_nautilus_gold.webp',
        vaultLocation: 'Geneva FreePort Vault Section B',
        activeResellRoomId: activeResell ? activeResell.roomId : '',
        activeResellPin: activeResell ? (activeResell.roomPin || activeResell.roomId) : '',
        activeResellStatus: activeResell ? getLotStatus(activeResell) : ''
      };
    });
  };

  function findActiveResellInList(allRooms, sourceRoom) {
    if (!sourceRoom || !Array.isArray(allRooms)) return null;
    let sourceId = String(sourceRoom.roomId || '');
    let originId = String(sourceRoom.resoldFromRoomId || '');
    if (!sourceId) return null;
    return allRooms.find(function (candidate) {
      if (!candidate || String(candidate.roomId || '') === sourceId) return false;
      let eff = candidate.status === 'PENDING_APPROVAL'
        ? 'PENDING_APPROVAL'
        : (candidate.status === 'REJECTED' ? 'REJECTED' : getLotStatus(candidate));
      if (eff !== 'PENDING_APPROVAL' && eff !== 'WAITING' && eff !== 'LIVE') return false;
      let candResoldFrom = String(candidate.resoldFromRoomId || '');
      let candRelistedFrom = String(candidate.relistedFromRoomId || '');
      return candResoldFrom === sourceId ||
        candRelistedFrom === sourceId ||
        (originId && candResoldFrom === originId);
    }) || null;
  }

  function hasSoldRelistChild(allRooms, sourceRoom) {
    if (!sourceRoom || !Array.isArray(allRooms)) return false;
    let sourceId = String(sourceRoom.roomId || '');
    let originId = String(sourceRoom.resoldFromRoomId || '');
    if (originId) {
      let originRoom = allRooms.find(function (r) { return r && String(r.roomId || '') === originId; });
      if (originRoom && originRoom.resoldSoldRoomId) return true;
    }
    return allRooms.some(function (candidate) {
      if (!candidate || String(candidate.roomId || '') === sourceId) return false;
      if (candidate.status !== 'ENDED' || candidate.settleOutcome !== 'SOLD') return false;
      let candResoldFrom = String(candidate.resoldFromRoomId || '');
      let candRelistedFrom = String(candidate.relistedFromRoomId || '');
      return candRelistedFrom === sourceId ||
        candResoldFrom === sourceId ||
        (originId && candResoldFrom === originId);
    });
  }

  AppCore.prototype.getActiveResellForRoom = function (roomId) {
    let room = this.getRoom(roomId);
    if (!room) return null;
    return findActiveResellInList(this.getRooms(), room);
  };

  AppCore.prototype.isRoomRelistSold = function (roomId) {
    let room = this.getRoom(roomId);
    if (!room) return false;
    return hasSoldRelistChild(this.getRooms(), room);
  };

  AppCore.prototype.resellLot = function (lotId, options) {
    let room = this.getRoom(lotId);
    if (!room) return { success: false, message: 'Không tìm thấy vật phẩm' };
    let curr = this.getCurrentUser();
    let allRooms = this.getRooms();

    let isUnsoldBySeller = Boolean(
      curr &&
      room.status === 'ENDED' &&
      String(room.sellerId) === String(curr.uid) &&
      (room.settleOutcome === 'NO_BIDS' || room.settleOutcome === 'CANCELLED' || room.settleOutcome === 'PAYMENT_DEFAULT' || !room.winnerUid)
    );
    if (!isUnsoldBySeller) {
      if (room.resoldSoldRoomId) {
        return { success: false, message: 'Vật phẩm này đã được bán lại và không còn trong kho đồ của bạn.' };
      }
      if (curr) {
        let currentInv = this.getUserInventory(curr.uid);
        let stillOwned = currentInv.some(function (it) {
          return it.roomId === room.roomId || it.lotId === (room.id || room.roomId);
        });
        if (!stillOwned) {
          return { success: false, message: 'Vật phẩm này không còn trong kho đồ của bạn.' };
        }
      }
    } else if (hasSoldRelistChild(allRooms, room)) {
      return { success: false, message: 'Tài sản này đã được bán lại thành công ở phiên tái niêm yết trước đó.' };
    }

    // Anti-duplicate guard (Phương án A): block resell/relist if an active child session already exists
    let activeResell = findActiveResellInList(allRooms, room);
    if (activeResell) {
      return {
        success: false,
        message: 'Vật phẩm này đang có phiên tái niêm yết (#' + (activeResell.roomPin || activeResell.roomId) + ') trên sàn, không thể đăng bán lại trùng lặp.',
        activeResellRoomId: activeResell.roomId,
        activeResellPin: activeResell.roomPin || activeResell.roomId
      };
    }

    let opts = (options && typeof options === 'object') ? options : {};
    let baseTitle = String(room.title || 'Vật phẩm đấu giá').replace(/^(\[Tái Niêm Yết\]\s*)+/, '');
    let basePrice = Number(room.finalPrice || room.currentPrice || room.startPrice || 100000);
    let defaultStart = isUnsoldBySeller
      ? Math.max(100000, Number(room.startPrice) || 100000)
      : Math.max(100000, Math.round(basePrice * 1.05));

    let resellStart = defaultStart;
    if (opts.startPrice !== undefined && opts.startPrice !== null && opts.startPrice !== '') {
      let parsedStart = Number(opts.startPrice);
      if (!Number.isSafeInteger(parsedStart) || parsedStart < 100000) {
        return { success: false, message: 'Giá khởi điểm tối thiểu là 100.000 ₫.' };
      }
      resellStart = parsedStart;
    }

    let defaultStep = Number(room.stepPrice) || Math.max(10000, Math.round(resellStart * 0.05));
    let maxAllowedStep = Math.max(10000, Math.floor(resellStart * 0.5));
    if (defaultStep > maxAllowedStep) defaultStep = maxAllowedStep;
    if (defaultStep < 10000) defaultStep = 10000;

    let resellStep = defaultStep;
    if (opts.stepPrice !== undefined && opts.stepPrice !== null && opts.stepPrice !== '') {
      let parsedStep = Number(opts.stepPrice);
      if (!Number.isSafeInteger(parsedStep) || parsedStep < 10000 || parsedStep > Math.floor(resellStart * 0.5)) {
        return { success: false, message: 'Bước giá phải từ 10.000 ₫ và không vượt quá 50% giá khởi điểm.' };
      }
      resellStep = parsedStep;
    }

    let defaultDurationSecs = (Number(room.durationSeconds) >= 60)
      ? Math.min(86400, Math.round(Number(room.durationSeconds)))
      : Math.min(86400, Math.max(60, Math.round((Number(room.durationMinutes) || 45) * 60)));

    let durationSecs = defaultDurationSecs;
    if (opts.durationSeconds !== undefined && opts.durationSeconds !== null && opts.durationSeconds !== '') {
      let parsedDur = Number(opts.durationSeconds);
      if (!Number.isSafeInteger(parsedDur) || parsedDur < 60 || parsedDur > 86400) {
        return { success: false, message: 'Thời lượng phiên tối thiểu 1 phút và tối đa 24 giờ.' };
      }
      durationSecs = parsedDur;
    }

    let pin = String(Math.floor(100000 + Math.random() * 900000));
    while (allRooms.some(function (r) { return String(r.roomPin) === pin; })) {
      pin = String(Math.floor(100000 + Math.random() * 900000));
    }

    let resellCat = normalizeCategorySlug(room.category);
    let resellCatName = resolveCategoryDisplayName(resellCat, room.categoryName, this.getCategories());

    // Preserve root won-room linkage even across chained relists of unsold resold lots
    let linkedOriginRoomId = isUnsoldBySeller ? (room.resoldFromRoomId || '') : room.roomId;
    let linkedOriginLotId = isUnsoldBySeller ? (room.resoldFromLotId || '') : (room.id || room.roomId);

    let newRoom = {
      roomId: 'room-' + pin,
      id: 'lot-' + pin,
      lotNumber: pin.substring(0, 3),
      roomPin: pin,
      createdAt: new Date().toISOString(),
      title: '[Tái Niêm Yết] ' + baseTitle,
      category: resellCat,
      categoryName: resellCatName,
      shortDesc: room.shortDesc,
      startPrice: resellStart,
      currentPrice: resellStart,
      stepPrice: resellStep,
      depositAmount: Math.round(resellStart * 0.15),
      status: 'WAITING',
      durationMinutes: durationSecs / 60,
      durationSeconds: durationSecs,
      startTime: null,
      endTime: null,
      featured: false,
      isNewCreated: true,
      baseLikes: 0,
      likedBy: [],
      likesCount: 0,
      resoldFromRoomId: linkedOriginRoomId,
      resoldFromLotId: linkedOriginLotId,
      relistedFromRoomId: isUnsoldBySeller ? room.roomId : '',
      leaderUid: '',
      leaderName: '',
      leaderPaddleId: '',
      participantsCount: 0,
      winnerUid: '',
      winnerName: '',
      winnerPaddleId: '',
      sellerId: curr ? curr.uid : 'usr-thang-6651',
      sellerName: curr ? curr.fullName : 'Phạm Ngọc Thắng',
      sellerPaddleId: curr ? curr.paddleId : '#PD-6651',
      images: room.images || [],
      specs: room.specs || {},
      appraisal: room.appraisal || {}
    };
    this.upsertRoom(newRoom);
    this.logAuditEvent('RESELL_LOT', 'đã tái niêm yết phiên "' + baseTitle + '"', curr ? curr.fullName : 'Nhà sưu tầm', {
      targetTitle: baseTitle,
      targetId: newRoom.roomId,
      targetPin: newRoom.roomPin || '',
      actorUid: curr ? curr.uid : ''
    });
    if (curr && curr.uid) {
      this.addNotificationForUser(curr.uid, {
        category: 'seller',
        color: 'gold',
        title: 'Tái niêm yết thành công',
        message: 'Vật phẩm "' + baseTitle + '" đã mở phòng chờ mã PIN #' + pin + '. Bạn có thể vào phòng để bắt đầu phiên.',
        link: 'live-room.html?room=' + pin
      });
    }
    return { success: true, newRoom: newRoom, room: newRoom };
  };

  AppCore.prototype.paySettlement = function (roomId) {
    let room = this.getRoom(roomId);
    if (!room) return { success: false, message: 'Không tìm thấy phiên' };
    if (room.isFullyPaid) return { success: false, message: 'Phiên đấu giá này đã được tất toán trước đó.' };
    let user = this.getCurrentUser();
    if (!user) return { success: false, message: 'Vui lòng đăng nhập' };
    
    let totalSaleAmount = Number(room.finalPrice || room.currentPrice || room.startPrice) || 0;
    let remaining = Math.max(0, totalSaleAmount - (Number(room.depositAmount) || 0));
    if (user.walletAvailable < remaining) {
      return { success: false, message: 'Số dư khả dụng không đủ để thanh toán phần còn lại!' };
    }
    
    user.walletAvailable -= remaining;
    let users = this.getUsers();
    let uIdx = users.findIndex(function (u) { return u.uid === user.uid; });
    if (uIdx > -1) users[uIdx].walletAvailable = user.walletAvailable;

    // Credit seller wallet with full hammer price when buyer completes settlement
    if (totalSaleAmount > 0 && room.sellerId && room.sellerId !== user.uid) {
      let sIdx = users.findIndex(function (u) { return u.uid === room.sellerId; });
      if (sIdx > -1) {
        users[sIdx].walletAvailable = (Number(users[sIdx].walletAvailable) || 0) + totalSaleAmount;
        this.addTransaction({
          uid: users[sIdx].uid,
          type: 'SETTLEMENT_PAYOUT',
          method: 'Nhận Tiền Bán Đấu Giá Thành Công',
          amount: totalSaleAmount,
          walletDelta: totalSaleAmount,
          hammerPrice: totalSaleAmount,
          roomId: room.roomId,
          roomPin: room.roomPin || '',
          roomTitle: room.title || '',
          actorRole: 'SELLER',
          title: 'Nhận tiền bán thành công phiên #' + (room.roomPin || room.roomId) + ' (' + room.title + ')',
          status: 'COMPLETED'
        });
        this.addNotificationForUser(users[sIdx].uid, {
          category: 'seller',
          color: 'green',
          title: 'Nhận tiền bán đấu giá thành công',
          message: 'Người mua đã tất toán phiên [' + room.title + '] với giá ' + this.formatCurrency(totalSaleAmount) + '. Số tiền đã được cộng vào ví khả dụng.',
          link: 'dashboard.html?tab=wallet'
        });
      }
    }
    
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    
    this.updateRoom(room.roomId, { isFullyPaid: true });
    this.logAuditEvent('PAY_SETTLEMENT', 'đã tất toán phiên "' + room.title + '"', user.fullName, {
      targetTitle: room.title,
      targetId: room.roomId,
      targetPin: room.roomPin || '',
      amount: remaining,
      actorUid: user.uid
    });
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

  let coreInstance = new AppCore();
  return { coreInstance, STORAGE_KEYS, getLotStatus };
}
