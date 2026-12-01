/**
 * AUCTION ENGINE - AUTH & USER IDENTITY MODULE
 * Manages demo accounts, login, register, session persistence, OTP password reset.
 */

import { maskSecureEmail, showToast } from './utils.js';

export const AUTH_STORAGE_KEYS = {
  USERS: 'AE_USERS_V10_FINAL',
  CURRENT_USER: 'AE_CURRENT_USER_V10_FINAL',
  LOGGED_OUT: 'AURELIA_LOGGED_OUT'
};

function getInitialUsers() {
    return [
      {
        uid: 'usr-thang-6651',
        fullName: 'Phạm Ngọc Thắng',
        mssv: '6651071071',
        email: 'thang.pn@aurelia.ch',
        paddleId: '#PD-6651',
        walletAvailable: 25000000000, // 25 Tỷ ₫
        walletEscrow: 0,
        role: 'admin',
        isAdmin: true,
        password: 'admin',
        avatar: 'assets/images/user_thang.webp',
        creditLimit: 50000000000
      },
      {
        uid: 'usr-tan-2048',
        fullName: 'Phan Minh Tân',
        mssv: '6651072048',
        email: 'tan.pm@aurelia.ch',
        paddleId: '#PD-2048',
        walletAvailable: 18000000000, // 18 Tỷ ₫
        walletEscrow: 360000000,
        role: 'VIP_COLLECTOR',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        creditLimit: 30000000000
      },
      {
        uid: 'usr-khoi-9912',
        fullName: 'Nguyễn Minh Khôi',
        mssv: '6651079912',
        email: 'khoi.nm@aurelia.ch',
        paddleId: '#PD-9912',
        walletAvailable: 15000000000, // 15 Tỷ ₫
        walletEscrow: 2175000000,
        role: 'PRO_BIDDER',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
        creditLimit: 25000000000
      },
      {
        uid: 'usr-bao-3390',
        fullName: 'Trần Hoàng Bảo',
        mssv: '6651073390',
        email: 'bao.th@aurelia.ch',
        paddleId: '#PD-3390',
        walletAvailable: 20000000000, // 20 Tỷ ₫
        walletEscrow: 2175000000,
        role: 'ART_CONNOISSEUR',
        avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=200&q=80',
        creditLimit: 40000000000
      }
    ];
  }

export class AuthService {
  constructor(storageKeys) {
    this.keys = storageKeys || AUTH_STORAGE_KEYS;
  }

  getUsers() {
    try {
      const raw = localStorage.getItem(this.keys.USERS);
      if (raw) {
        const users = JSON.parse(raw);
        if (Array.isArray(users) && users.length > 0) return users;
      }
    } catch (e) {}
    const def = getInitialUsers();
    this.saveUsers(def);
    return def;
  }

  saveUsers(users) {
    try {
      localStorage.setItem(this.keys.USERS, JSON.stringify(users));
    } catch (e) {}
  }

  getCurrentUser() {
    try {
      const isLoggedOut = localStorage.getItem('AURELIA_LOGGED_OUT') === 'true' || localStorage.getItem('AE_AUTH_LOGGED_OUT') === 'true';
      if (isLoggedOut) return null;

      const raw = localStorage.getItem(this.keys.CURRENT_USER);
      if (raw) {
        const user = JSON.parse(raw);
        if (user && user.uid) return user;
      }
    } catch (e) {}

    const users = this.getUsers();
    const def = users.find(u => u.uid === 'usr-thang-6651') || users[0];
    if (def) {
      this.saveCurrentUser(def);
    }
    return def;
  }

  saveCurrentUser(user) {
    try {
      if (!user) {
        localStorage.removeItem(this.keys.CURRENT_USER);
      } else {
        localStorage.setItem(this.keys.CURRENT_USER, JSON.stringify(user));
      }
    } catch (e) {}
  }

  switchUser(uidOrPaddle) {
    const users = this.getUsers();
    const target = users.find(u => u.uid === uidOrPaddle || u.paddleId === uidOrPaddle || u.fullName.toLowerCase() === (uidOrPaddle || '').toLowerCase());
    if (target) {
      localStorage.removeItem('AURELIA_LOGGED_OUT');
      localStorage.removeItem('AE_AUTH_LOGGED_OUT');
      this.saveCurrentUser(target);
      if (typeof window !== 'undefined' && window.showToast) {
        window.showToast('Chuyển Đổi Danh Tính', 'Đang hoạt động với tư cách: ' + target.fullName + ' (' + target.paddleId + ')', 'success');
      }
      return target;
    }
    return null;
  }

  quickLogin(uidOrPaddle) {
    return this.switchUser(uidOrPaddle);
  }

  login(emailOrName, password) {
    const users = this.getUsers();
    const norm = (emailOrName || '').trim().toLowerCase();
    const target = users.find(u =>
      (u.email && u.email.toLowerCase() === norm) ||
      (u.fullName && u.fullName.toLowerCase() === norm) ||
      (u.paddleId && u.paddleId.toLowerCase() === norm)
    );

    if (!target) {
      return { success: false, message: 'Tài khoản không tồn tại trên hệ thống.' };
    }
    if (target.isLocked) {
      return { success: false, message: 'Tài khoản đã bị tạm khóa bởi Quản trị viên.' };
    }
    if (password && target.password && target.password !== password) {
      return { success: false, message: 'Mật khẩu xác thực không chính xác.' };
    }

    localStorage.removeItem('AURELIA_LOGGED_OUT');
    localStorage.removeItem('AE_AUTH_LOGGED_OUT');
    this.saveCurrentUser(target);
    return { success: true, user: target };
  }

  logout() {
    localStorage.setItem('AURELIA_LOGGED_OUT', 'true');
    localStorage.setItem('AE_AUTH_LOGGED_OUT', 'true');
    this.saveCurrentUser(null);
    if (typeof window !== 'undefined' && window.showToast) {
      window.showToast('Đăng Xuất Thành Công', 'Đã xóa phiên đăng nhập hiện tại.', 'info');
    }
    return true;
  }

  register(fullName, email, password, initialBalance) {
    if (!fullName || !email) {
      return { success: false, message: 'Vui lòng điền họ tên và email hợp lệ.' };
    }
    const users = this.getUsers();
    const normEmail = email.trim().toLowerCase();
    if (users.some(u => u.email && u.email.toLowerCase() === normEmail)) {
      return { success: false, message: 'Email này đã được đăng ký trước đó.' };
    }

    const newPaddleNum = Math.floor(1000 + Math.random() * 9000);
    const balance = typeof initialBalance === 'number' ? initialBalance : 500000000; // 500M VND default

    const newUser = {
      uid: 'usr-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 4),
      fullName: fullName.trim(),
      mssv: '',
      email: normEmail,
      paddleId: '#PD-' + newPaddleNum,
      walletAvailable: balance,
      walletEscrow: 0,
      role: 'VIP_COLLECTOR',
      isAdmin: false,
      password: password || '123456',
      avatar: '/assets/images/user_avatar.webp',
      creditLimit: balance * 2
    };

    users.push(newUser);
    this.saveUsers(users);
    this.saveCurrentUser(newUser);
    localStorage.removeItem('AURELIA_LOGGED_OUT');
    localStorage.removeItem('AE_AUTH_LOGGED_OUT');
    return { success: true, user: newUser };
  }

  guestJoinByPin(pin, guestName) {
    const safePin = String(pin || '').trim();
    const guestPaddle = '#GUEST-' + Math.floor(1000 + Math.random() * 9000);
    const guestUser = {
      uid: 'usr-guest-' + Date.now().toString(36),
      fullName: guestName || ('Khách #' + safePin),
      paddleId: guestPaddle,
      walletAvailable: 100000000,
      walletEscrow: 0,
      role: 'GUEST',
      isAdmin: false,
      isGuest: true,
      avatar: '/assets/images/user_avatar.webp'
    };
    this.saveCurrentUser(guestUser);
    localStorage.removeItem('AURELIA_LOGGED_OUT');
    return guestUser;
  }

  requestPasswordReset(email) {
    const users = this.getUsers();
    const norm = (email || '').trim().toLowerCase();
    const user = users.find(u => u.email && u.email.toLowerCase() === norm);
    if (!user) {
      return { success: false, message: 'Không tìm thấy tài khoản với email này.' };
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    try {
      sessionStorage.setItem('AE_RESET_OTP_' + norm, JSON.stringify({ otp, expires: Date.now() + 10 * 60 * 1000 }));
    } catch (e) {}
    return {
      success: true,
      otp,
      maskedEmail: maskSecureEmail(norm),
      message: 'Mã xác thực 6 số đã được gửi tới ' + maskSecureEmail(norm)
    };
  }

  verifyAndResetPassword(email, otp, newPassword, confirmPassword) {
    if (!newPassword || newPassword.length < 4) {
      return { success: false, message: 'Mật khẩu mới phải từ 4 ký tự trở lên.' };
    }
    if (newPassword !== confirmPassword) {
      return { success: false, message: 'Mật khẩu xác nhận không trùng khớp.' };
    }
    const norm = (email || '').trim().toLowerCase();
    let storedOtp = null;
    try {
      const raw = sessionStorage.getItem('AE_RESET_OTP_' + norm);
      if (raw) storedOtp = JSON.parse(raw);
    } catch (e) {}

    if (!storedOtp || storedOtp.otp !== String(otp).trim()) {
      return { success: false, message: 'Mã OTP không chính xác hoặc đã hết hạn.' };
    }

    const users = this.getUsers();
    const u = users.find(x => x.email && x.email.toLowerCase() === norm);
    if (!u) return { success: false, message: 'Tài khoản không tồn tại.' };

    u.password = newPassword;
    this.saveUsers(users);
    sessionStorage.removeItem('AE_RESET_OTP_' + norm);
    return { success: true, message: 'Đổi mật khẩu thành công. Bạn có thể đăng nhập ngay.' };
  }

  toggleUserLock(uid) {
    const users = this.getUsers();
    const u = users.find(x => x.uid === uid);
    if (!u) return false;
    u.isLocked = !u.isLocked;
    this.saveUsers(users);
    return u.isLocked;
  }
}

export const authService = new AuthService();

if (typeof window !== 'undefined') {
  window.authService = authService;
  window.getInitialUsers = getInitialUsers;
}
