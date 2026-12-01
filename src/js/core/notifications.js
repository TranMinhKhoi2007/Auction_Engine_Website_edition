/**
 * AUCTION ENGINE - NOTIFICATIONS MODULE
 * Per-user notifications across 4 categories with 3 priority colors and deep-links.
 */

export function attachNotificationMethods(AppCore, { localStorage, STORAGE_KEYS, sharedBrowser }) {
  function normalizeNotificationColor(colorOrType) {
    if (colorOrType === 'red' || colorOrType === 'error') return 'red';
    if (colorOrType === 'green' || colorOrType === 'success') return 'green';
    return 'gold';
  }

  function colorToNotifType(color) {
    if (color === 'red') return 'error';
    if (color === 'green') return 'success';
    return 'warning';
  }

  function getNotifStorageKey(uid) {
    return (STORAGE_KEYS.NOTIFICATIONS || 'AE_NOTIFICATIONS_V10_FINAL') + '_' + uid;
  }

  AppCore.prototype.getNotifications = function (customUserId) {
    try {
      if (sharedBrowser && !customUserId) {
        var clientData = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
        return clientData ? JSON.parse(clientData) : [];
      }
      var user = customUserId ? { uid: customUserId } : this.getCurrentUser();
      if (user && user.uid) {
        var userData = localStorage.getItem(getNotifStorageKey(user.uid));
        if (userData) return JSON.parse(userData);
      }
      var data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  };

  AppCore.prototype.addNotificationForUser = function (targetUid, payload) {
    if (!targetUid || !payload) return null;
    var uid = String(targetUid);
    var color = normalizeNotificationColor(payload.color || payload.type);
    var now = Date.now();
    var newNotif = {
      id: 'notif-' + now + '-' + Math.floor(100 + Math.random() * 900),
      uid: uid,
      category: payload.category || 'system',
      color: color,
      type: colorToNotifType(color),
      title: payload.title || 'Thông báo mới',
      message: payload.message || '',
      link: payload.link || '',
      timestamp: now,
      read: false
    };

    var key = getNotifStorageKey(uid);
    var list = [];
    try {
      var raw = localStorage.getItem(key);
      list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
    } catch (e) {
      list = [];
    }
    list.unshift(newNotif);
    if (list.length > 60) list = list.slice(0, 60);
    localStorage.setItem(key, JSON.stringify(list));

    var curr = this.getCurrentUser();
    if (!sharedBrowser && curr && curr.uid === uid) {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
    }

    this.broadcast('NOTIFICATION_ADDED', { uid: uid, notification: newNotif });
    return newNotif;
  };

  AppCore.prototype.addNotification = function (titleOrPayload, message, type, extra) {
    var curr = this.getCurrentUser();
    var payload = (titleOrPayload && typeof titleOrPayload === 'object')
      ? titleOrPayload
      : Object.assign({ title: titleOrPayload, message: message, type: type }, extra || {});

    if (curr && curr.uid) {
      return this.addNotificationForUser(curr.uid, payload);
    }
    return null;
  };

  AppCore.prototype.getUnreadNotifCount = function () {
    var notifs = this.getNotifications();
    return notifs.filter(function (n) { return !n.read; }).length;
  };

  AppCore.prototype.markNotifAsRead = function (notifId) {
    if (!notifId) return false;
    var notifs = this.getNotifications();
    var changed = false;
    notifs.forEach(function (n) {
      if (n.id === notifId && !n.read) {
        n.read = true;
        changed = true;
      }
    });
    var curr = this.getCurrentUser();
    if (curr && curr.uid) {
      localStorage.setItem(getNotifStorageKey(curr.uid), JSON.stringify(notifs));
    }
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    if (changed) this.broadcast('NOTIFICATIONS_READ', { notifId: notifId });
    return true;
  };

  AppCore.prototype.markNotifsAsRead = function () {
    var notifs = this.getNotifications();
    notifs.forEach(function (n) { n.read = true; });
    var curr = this.getCurrentUser();
    if (curr && curr.uid) {
      localStorage.setItem(getNotifStorageKey(curr.uid), JSON.stringify(notifs));
    }
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    this.broadcast('NOTIFICATIONS_READ', {});
    return true;
  };

  AppCore.prototype.clearNotifications = function () {
    var curr = this.getCurrentUser();
    if (curr && curr.uid) {
      localStorage.setItem(getNotifStorageKey(curr.uid), JSON.stringify([]));
    }
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
    this.broadcast('NOTIFICATIONS_READ', {});
    return true;
  };

  AppCore.prototype.notifyWatchlistRoomLive = function (room) {
    if (!room) return;
    var self = this;
    var users = this.getUsers();
    var pinOrId = room.roomPin || room.roomId;
    users.forEach(function (u) {
      if (!u || !u.uid || u.uid === room.sellerId) return;
      var wl = self.getWatchlist(u.uid);
      if (wl.indexOf(room.roomId) > -1 || (room.roomPin && wl.indexOf(room.roomPin) > -1)) {
        self.addNotificationForUser(u.uid, {
          category: 'watchlist',
          color: 'gold',
          title: 'Phiên theo dõi đã mở sàn',
          message: 'Phiên [' + room.title + '] bạn theo dõi đã chính thức mở sàn.',
          link: 'live-room.html?room=' + pinOrId
        });
      }
    });
  };
}
