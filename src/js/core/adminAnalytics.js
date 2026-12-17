/**
 * AUCTION ENGINE - ADMIN ANALYTICS, ALERTS & HUMAN ACTIVITY HELPERS
 * Pure calculations derived from live store entities. Zero hardcoded numbers or dummy labels.
 */

import { formatCurrency } from './formatters.js';

export const CATEGORY_CHART_PALETTE = [
  '#E6AE46', // Primary Gold
  '#38BDF8', // Collector Blue
  '#10B981', // Live Emerald
  '#A78BFA', // Soft Violet
  '#FB7185', // Crimson Warning Accent
  '#2DD4BF'  // Jade
];

export const TECHNICAL_AUDIT_ACTIONS = new Set([
  'markNotifAsRead',
  'markNotifsAsRead',
  'clearNotifications',
  'toggleWatchlist',
  'updateProfile',
  'topupWallet',
  'TOPUP_WALLET',
  'depositEscrow',
  'DEPOSIT_ESCROW',
  'placeBid',
  'PLACE_BID'
]);

export const AUDIT_ACTION_GROUP_LABELS = {
  ALL: 'Tất cả loại hoạt động',
  LIFECYCLE: 'Vòng đời phiên',
  GOVERNANCE: 'Kiểm duyệt & Quản trị',
  SECURITY: 'Tài khoản & Bảo mật'
};

export const AUDIT_DATE_RANGE_LABELS = {
  ALL: 'Mọi thời điểm',
  TODAY: 'Hôm nay',
  '7D': '7 ngày gần nhất',
  '30D': '30 ngày gần nhất',
  CUSTOM: 'Tùy chỉnh'
};

const AUDIT_ACTION_META = {
  createRoom: { label: 'Tạo phiên đấu giá', tone: 'info', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  CREATE_ROOM: { label: 'Tạo phiên đấu giá', tone: 'info', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  startAuction: { label: 'Mở sàn đấu giá', tone: 'success', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  AUCTION_STARTED: { label: 'Mở sàn đấu giá', tone: 'success', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  settleAuction: { label: 'Chốt phiên đấu giá', tone: 'success', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  AUCTION_SETTLED: { label: 'Chốt phiên đấu giá', tone: 'success', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  PAY_SETTLEMENT: { label: 'Tất toán phiên đấu giá', tone: 'success', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  cancelAuction: { label: 'Hủy phiên đấu giá', tone: 'danger', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  AUCTION_CANCELLED: { label: 'Hủy phiên đấu giá', tone: 'danger', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  resellLot: { label: 'Tái niêm yết tài sản', tone: 'info', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },
  RESELL_LOT: { label: 'Tái niêm yết tài sản', tone: 'info', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: false },

  approveRoom: { label: 'Duyệt phiên đấu giá', tone: 'success', category: 'room', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  APPROVE_ROOM: { label: 'Duyệt phiên đấu giá', tone: 'success', category: 'room', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  rejectRoom: { label: 'Từ chối phiên đấu giá', tone: 'danger', category: 'room', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  REJECT_ROOM: { label: 'Từ chối phiên đấu giá', tone: 'danger', category: 'room', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  deleteRoom: { label: 'Xóa phiên đấu giá', tone: 'danger', category: 'room', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  ROOM_DELETED: { label: 'Xóa phiên đấu giá', tone: 'danger', category: 'room', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  toggleUserLock: { label: 'Khóa / mở khóa tài khoản', tone: 'warning', category: 'user', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  TOGGLE_USER_LOCK: { label: 'Khóa / mở khóa tài khoản', tone: 'warning', category: 'user', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  addCategory: { label: 'Thêm danh mục', tone: 'info', category: 'category', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  deleteCategory: { label: 'Xóa danh mục', tone: 'danger', category: 'category', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  resetDemoData: { label: 'Khôi phục dữ liệu mẫu', tone: 'warning', category: 'system', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },
  recoverLegacyProfile: { label: 'Khôi phục dữ liệu cũ', tone: 'neutral', category: 'user', group: 'GOVERNANCE', adminOnly: true, isTechnical: false },

  register: { label: 'Đăng ký tài khoản', tone: 'info', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },
  USER_REGISTER: { label: 'Đăng ký tài khoản', tone: 'info', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },
  ADMIN_LOGIN: { label: 'Đăng nhập quản trị', tone: 'info', category: 'auth', group: 'SECURITY', adminOnly: true, isTechnical: false },
  USER_LOGIN: { label: 'Đăng nhập hệ thống', tone: 'info', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },
  login: { label: 'Đăng nhập hệ thống', tone: 'info', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },
  USER_LOGOUT: { label: 'Đăng xuất hệ thống', tone: 'neutral', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },
  logout: { label: 'Đăng xuất hệ thống', tone: 'neutral', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },
  AUTH_SECURITY: { label: 'Bảo mật tài khoản', tone: 'info', category: 'auth', group: 'SECURITY', adminOnly: false, isTechnical: false },

  // Legacy noisy/redundant actions (hidden from Audit Log by default)
  depositEscrow: { label: 'Nộp tiền ký quỹ', tone: 'warning', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: true },
  DEPOSIT_ESCROW: { label: 'Nộp tiền ký quỹ', tone: 'warning', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: true },
  placeBid: { label: 'Đặt giá đấu', tone: 'warning', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: true },
  PLACE_BID: { label: 'Đặt giá đấu', tone: 'warning', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: true },
  topupWallet: { label: 'Nạp tiền vào ví', tone: 'warning', category: 'wallet', group: 'LIFECYCLE', adminOnly: false, isTechnical: true },
  markNotifAsRead: { label: 'Đánh dấu đã đọc', tone: 'neutral', category: 'notification', group: 'SECURITY', adminOnly: false, isTechnical: true },
  markNotifsAsRead: { label: 'Đánh dấu đã đọc', tone: 'neutral', category: 'notification', group: 'SECURITY', adminOnly: false, isTechnical: true },
  clearNotifications: { label: 'Xóa thông báo', tone: 'danger', category: 'notification', group: 'SECURITY', adminOnly: false, isTechnical: true },
  toggleWatchlist: { label: 'Theo dõi phiên', tone: 'neutral', category: 'room', group: 'LIFECYCLE', adminOnly: false, isTechnical: true },
  updateProfile: { label: 'Cập nhật hồ sơ', tone: 'neutral', category: 'user', group: 'SECURITY', adminOnly: false, isTechnical: true }
};

const ACTION_HUMAN_MAP = {
  createRoom: { verb: 'đã tạo phiên', kind: 'create', danger: false },
  CREATE_ROOM: { verb: 'đã tạo phiên', kind: 'create', danger: false },
  approveRoom: { verb: 'đã duyệt phiên', kind: 'approve', danger: false },
  APPROVE_ROOM: { verb: 'đã duyệt phiên', kind: 'approve', danger: false },
  rejectRoom: { verb: 'đã từ chối phiên', kind: 'danger', danger: true },
  REJECT_ROOM: { verb: 'đã từ chối phiên', kind: 'danger', danger: true },
  deleteRoom: { verb: 'đã xóa phiên', kind: 'danger', danger: true },
  ROOM_DELETED: { verb: 'đã xóa phiên', kind: 'danger', danger: true },
  startAuction: { verb: 'đã mở sàn phiên', kind: 'approve', danger: false },
  AUCTION_STARTED: { verb: 'đã mở sàn phiên', kind: 'approve', danger: false },
  settleAuction: { verb: 'đã chốt phiên', kind: 'settle', danger: false },
  AUCTION_SETTLED: { verb: 'đã chốt phiên', kind: 'settle', danger: false },
  cancelAuction: { verb: 'đã hủy phiên', kind: 'danger', danger: true },
  AUCTION_CANCELLED: { verb: 'đã hủy phiên', kind: 'danger', danger: true },
  resellLot: { verb: 'đã tái niêm yết phiên', kind: 'create', danger: false },
  RESELL_LOT: { verb: 'đã tái niêm yết phiên', kind: 'create', danger: false },
  depositEscrow: { verb: 'đã nộp tiền ký quỹ cho phiên', kind: 'finance', danger: false },
  DEPOSIT_ESCROW: { verb: 'đã nộp tiền ký quỹ cho phiên', kind: 'finance', danger: false },
  placeBid: { verb: 'đã đặt giá cho phiên', kind: 'finance', danger: false },
  PLACE_BID: { verb: 'đã đặt giá cho phiên', kind: 'finance', danger: false },
  toggleUserLock: { verb: 'đã cập nhật trạng thái tài khoản', kind: 'danger', danger: true },
  TOGGLE_USER_LOCK: { verb: 'đã cập nhật trạng thái tài khoản', kind: 'danger', danger: true },
  addCategory: { verb: 'đã thêm danh mục', kind: 'create', danger: false },
  deleteCategory: { verb: 'đã xóa danh mục', kind: 'danger', danger: true },
  topupWallet: { verb: 'đã nạp tiền vào ví', kind: 'finance', danger: false },
  PAY_SETTLEMENT: { verb: 'đã tất toán phiên', kind: 'settle', danger: false },
  USER_REGISTER: { verb: 'đã đăng ký tài khoản', kind: 'create', danger: false },
  ADMIN_LOGIN: { verb: 'đã đăng nhập khu vực quản trị', kind: 'approve', danger: false },
  USER_LOGIN: { verb: 'đã đăng nhập hệ thống', kind: 'approve', danger: false },
  USER_LOGOUT: { verb: 'đã đăng xuất khỏi hệ thống', kind: 'settle', danger: false },
  AUTH_SECURITY: { verb: 'đã cập nhật bảo mật tài khoản', kind: 'approve', danger: false },
  resetDemoData: { verb: 'đã khôi phục dữ liệu mẫu', kind: 'danger', danger: true }
};

const DAY_MS = 86_400_000;
const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCompactVND(amount) {
  const val = Number(amount) || 0;
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    const billions = val / 1_000_000_000;
    const formatted = new Intl.NumberFormat('vi-VN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(billions);
    return `${formatted} Tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    const millions = val / 1_000_000;
    const formatted = new Intl.NumberFormat('vi-VN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1
    }).format(millions);
    return `${formatted} Tr ₫`;
  }
  return formatCurrency(val);
}

function parseTimestampMs(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (!raw) return null;
  const text = String(raw).trim();
  // Parse Vietnamese locale strings FIRST ("21:07:18 9/12/2026" or "9/12/2026, 21:07:18")
  // so V8 Date.parse never misinterprets DD/MM/YYYY as US MM/DD/YYYY.
  const viTimeFirst = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?,?\s+(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (viTimeFirst) {
    const [, h, m, s = '0', d, mo, y] = viTimeFirst;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(m), Number(s)).getTime();
  }
  const viDateFirst = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (viDateFirst) {
    const [, d, mo, y, h = '0', m = '0', s = '0'] = viDateFirst;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(m), Number(s)).getTime();
  }
  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) return parsed;
  return null;
}

export function formatRelativeTimeVi(createdAtOrStr, now = Date.now()) {
  const ts = parseTimestampMs(createdAtOrStr);
  if (!ts) return String(createdAtOrStr || 'Gần đây');
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 30) return `${diffDays} ngày trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

function isSoldRoom(room, effStatus) {
  if (!room) return false;
  if (room.settleOutcome === 'SOLD') return true;
  if (effStatus !== 'ENDED') return false;
  if (!room.winnerUid) return false;
  return !['NO_BIDS', 'CANCELLED', 'PAYMENT_DEFAULT'].includes(room.settleOutcome);
}

function startOfDayMs(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Computes actionable admin alerts matching GET /admin/dashboard/alerts contract.
 * Returns only items with count > 0 sorted by urgency.
 */
export function computeDashboardAlerts({
  rooms = [],
  txs = [],
  deposits = [],
  now = Date.now(),
  getLotStatus
} = {}) {
  const resolveStatus = typeof getLotStatus === 'function'
    ? getLotStatus
    : (r) => (r && r.status) || 'WAITING';

  let pendingApprovalCount = 0;
  let waitingOpenCount = 0;
  let upcoming30mCount = 0;
  let violationCount = 0;

  const endedOrRejectedRoomIds = new Set();

  for (const r of rooms) {
    if (!r) continue;
    const eff = resolveStatus(r);
    if (r.status === 'PENDING_APPROVAL') {
      pendingApprovalCount++;
    } else if (r.status === 'REJECTED') {
      if (r.violationStatus !== 'RESOLVED') violationCount++;
      endedOrRejectedRoomIds.add(r.roomId);
    } else if (eff === 'WAITING') {
      waitingOpenCount++;
      const sched = parseTimestampMs(r.scheduledStartTime || r.startTime);
      if (sched && sched > now && sched <= now + 30 * 60_000) {
        upcoming30mCount++;
      }
    } else if (eff === 'ENDED') {
      endedOrRejectedRoomIds.add(r.roomId);
      if (r.settleOutcome === 'PAYMENT_DEFAULT' && r.violationStatus !== 'RESOLVED') {
        violationCount++;
      }
    }
  }

  let stuckTransactionsCount = 0;
  for (const t of txs) {
    if (!t) continue;
    const st = String(t.status || '').toUpperCase();
    if (['PENDING', 'FAILED', 'ERROR', 'FORFEITED', 'SUSPENDED', 'STUCK'].includes(st)) {
      stuckTransactionsCount++;
    }
  }
  for (const d of deposits) {
    if (d && d.status === 'LOCKED' && endedOrRejectedRoomIds.has(d.roomId)) {
      stuckTransactionsCount++;
    }
  }

  const alerts = [];
  if (pendingApprovalCount > 0) {
    alerts.push({
      type: 'pending_approval',
      count: pendingApprovalCount,
      severity: 'high',
      severityLabel: 'Khẩn cấp',
      label: `${pendingApprovalCount} phiên chờ duyệt`,
      actionLabel: 'Duyệt trong Quản lý phiên',
      tab: 'adm-auctions',
      filter: 'PENDING_APPROVAL',
      link: 'admin.html?tab=adm-auctions&filter=PENDING_APPROVAL'
    });
  }
  if (upcoming30mCount > 0) {
    alerts.push({
      type: 'upcoming_30m',
      count: upcoming30mCount,
      severity: 'high',
      severityLabel: 'Sắp mở',
      label: `${upcoming30mCount} phiên sắp bắt đầu trong 30 phút`,
      actionLabel: 'Sắp xếp theo giờ mở',
      tab: 'adm-auctions',
      filter: 'UPCOMING_30M',
      link: 'admin.html?tab=adm-auctions&filter=UPCOMING_30M'
    });
  }
  if (violationCount > 0) {
    alerts.push({
      type: 'unresolved_violations',
      count: violationCount,
      severity: 'high',
      severityLabel: 'Cần xử lý',
      label: `${violationCount} báo cáo vi phạm chưa xử lý`,
      actionLabel: 'Kiểm tra hồ sơ',
      tab: 'adm-products',
      filter: 'UNRESOLVED',
      link: 'admin.html?tab=adm-products&filter=UNRESOLVED'
    });
  }
  if (stuckTransactionsCount > 0) {
    alerts.push({
      type: 'stuck_transactions',
      count: stuckTransactionsCount,
      severity: 'medium',
      severityLabel: 'Cảnh báo',
      label: `${stuckTransactionsCount} giao dịch bị treo hoặc lỗi`,
      actionLabel: 'Kiểm tra giao dịch',
      tab: 'adm-transactions',
      filter: 'ISSUES',
      link: 'admin.html?tab=adm-transactions&filter=ISSUES'
    });
  }
  if (waitingOpenCount > 0) {
    alerts.push({
      type: 'waiting_rooms',
      count: waitingOpenCount,
      severity: 'low',
      severityLabel: 'Theo dõi',
      label: `${waitingOpenCount} phiên chờ mở`,
      actionLabel: 'Xem phiên chờ mở',
      tab: 'adm-auctions',
      filter: 'WAITING',
      link: 'admin.html?tab=adm-auctions&filter=WAITING'
    });
  }

  return alerts.sort((a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9));
}

function extractTxRoomKeys(tx) {
  const keys = new Set();
  if (!tx || typeof tx !== 'object') return keys;
  if (tx.roomId) keys.add(String(tx.roomId).trim().toLowerCase());
  if (tx.roomPin) keys.add(String(tx.roomPin).trim().toLowerCase());
  const rawText = String(tx.desc || tx.title || '');
  const pinMatch = rawText.match(/#(?:LOT-)?(\d{3,8})/i) || rawText.match(/Lot\s*#(\d{2,6})/i);
  if (pinMatch) {
    const code = pinMatch[1].toLowerCase();
    keys.add(code);
    keys.add('room-' + code);
    keys.add('lot-' + code);
  }
  return keys;
}

function hasSharedKey(setA, setB) {
  if (!setA || !setB || !setA.size || !setB.size) return false;
  for (const k of setA) {
    if (setB.has(k)) return true;
  }
  return false;
}

/**
 * Extracts deduplicated completed auction settlement events from raw ledger transactions.
 * Pairs modern SETTLEMENT + SETTLEMENT_PAYOUT entries (emitted together within seconds)
 * so each settled auction is counted once, while preserving legacy SETTLEMENT records
 * created before SETTLEMENT_PAYOUT existed.
 */
export function extractSettledLedgerEvents(txs = []) {
  const payouts = [];
  const settlements = [];

  for (const tx of txs || []) {
    if (!tx || typeof tx !== 'object') continue;
    const type = String(tx.type || '').toUpperCase();
    const status = String(tx.status || '').toUpperCase();
    if (['FAILED', 'ERROR', 'FORFEITED', 'CANCELLED'].includes(status)) continue;

    const amount = Number(tx.hammerPrice || tx.amount) || 0;
    if (amount <= 0) continue;
    const timestamp = parseTimestampMs(tx.timestamp ?? tx.createdAt);
    const keys = extractTxRoomKeys(tx);

    if (type === 'SETTLEMENT_PAYOUT') {
      payouts.push({ tx, amount, timestamp, keys, matched: false });
    } else if (type === 'SETTLEMENT') {
      if (!status || status === 'COMPLETED' || status === 'SUCCESS') {
        settlements.push({ tx, amount, timestamp, keys });
      }
    }
  }

  const events = payouts.map((p) => ({
    tx: p.tx,
    amount: p.amount,
    timestamp: p.timestamp,
    keys: p.keys,
    hasPayout: true
  }));

  for (const s of settlements) {
    let matchedPayout = null;
    for (const p of payouts) {
      if (p.matched) continue;
      const sameRoom = hasSharedKey(s.keys, p.keys);
      const timeClose = s.timestamp !== null && p.timestamp !== null
        ? Math.abs(s.timestamp - p.timestamp) <= 120_000
        : true;
      const sameAmount = Math.abs(s.amount - p.amount) < 1;

      if ((sameRoom && timeClose) || (!s.keys.size && !p.keys.size && sameAmount && timeClose)) {
        matchedPayout = p;
        break;
      }
    }
    if (matchedPayout) {
      matchedPayout.matched = true;
      // Enrich paired event keys if settlement carried extra room metadata
      for (const k of s.keys) matchedPayout.keys.add(k);
    } else {
      events.push({
        tx: s.tx,
        amount: s.amount,
        timestamp: s.timestamp,
        keys: s.keys,
        hasPayout: false
      });
    }
  }

  return events;
}

/**
 * Computes consistent summary strip metrics for Admin Transactions Ledger.
 */
export function computeTransactionLedgerSummary({
  txs = [],
  deposits = []
} = {}) {
  const totalLockedEscrow = (deposits || [])
    .filter((d) => d && d.status === 'LOCKED')
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const settledEvents = extractSettledLedgerEvents(txs);
  const totalDisbursedPayout = settledEvents.reduce((sum, ev) => sum + ev.amount, 0);
  const totalVolume = (txs || []).reduce((sum, t) => sum + (Number(t?.amount) || 0), 0);

  return {
    totalLockedEscrow,
    totalDisbursedPayout,
    totalVolume,
    settledCount: settledEvents.length
  };
}

/**
 * Computes thin-strip KPI metrics, 7-day trend series, period comparisons, and non-zero category distribution.
 */
export function computeAdminAnalytics({
  rooms = [],
  users = [],
  cats = [],
  deposits = [],
  txs = [],
  now = Date.now(),
  getLotStatus
} = {}) {
  const resolveStatus = typeof getLotStatus === 'function'
    ? getLotStatus
    : (r) => (r && r.status) || 'WAITING';

  let pendingCount = 0;
  let liveCount = 0;
  let waitingCount = 0;
  let endedCount = 0;
  let rejectedCount = 0;

  const soldRooms = [];
  const recordedSoldEntries = [];
  const roomByKey = new Map();
  const roomCountByCat = Object.create(null);

  const todayStart = startOfDayMs(now);
  const currentPeriodStart = todayStart - 6 * DAY_MS;
  const prevPeriodStart = currentPeriodStart - 7 * DAY_MS;

  let currentGmvWindow = 0;
  let prevGmvWindow = 0;
  let currentCreatedWindow = 0;
  let prevCreatedWindow = 0;

  const dailyBuckets = new Map();
  const dailyTrend = [];
  for (let i = 6; i >= 0; i--) {
    const dayTs = todayStart - i * DAY_MS;
    const d = new Date(dayTs);
    const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    const entry = { dayTs, label, createdCount: 0, soldCount: 0, revenue: 0 };
    dailyBuckets.set(dayTs, entry);
    dailyTrend.push(entry);
  }

  for (const r of rooms) {
    if (!r) continue;
    if (r.roomId) roomByKey.set(String(r.roomId).trim().toLowerCase(), r);
    if (r.roomPin) roomByKey.set(String(r.roomPin).trim().toLowerCase(), r);
    if (r.lotNumber) roomByKey.set('lot-' + String(r.lotNumber).trim().toLowerCase(), r);

    const eff = resolveStatus(r);
    const catKey = r.category || 'other';
    roomCountByCat[catKey] = (roomCountByCat[catKey] || 0) + 1;

    if (r.status === 'REJECTED') {
      rejectedCount++;
    } else if (r.status === 'PENDING_APPROVAL') {
      pendingCount++;
    } else if (eff === 'LIVE') {
      liveCount++;
    } else if (eff === 'WAITING') {
      waitingCount++;
    } else if (eff === 'ENDED') {
      endedCount++;
    }

    const createdMs = parseTimestampMs(r.createdAt || r.startTime);
    if (createdMs) {
      const cDay = startOfDayMs(createdMs);
      if (dailyBuckets.has(cDay)) {
        dailyBuckets.get(cDay).createdCount += 1;
      }
      if (createdMs >= currentPeriodStart && createdMs <= now) {
        currentCreatedWindow++;
      } else if (createdMs >= prevPeriodStart && createdMs < currentPeriodStart) {
        prevCreatedWindow++;
      }
    }

    if (isSoldRoom(r, eff)) {
      soldRooms.push(r);
      const val = Number(r.finalPrice || r.currentPrice) || 0;
      const settledMs = parseTimestampMs(r.settledAt || r.endTime);
      const rKeys = new Set();
      if (r.roomId) rKeys.add(String(r.roomId).trim().toLowerCase());
      if (r.roomPin) rKeys.add(String(r.roomPin).trim().toLowerCase());
      if (r.lotNumber) {
        const lotStr = String(r.lotNumber).trim().toLowerCase();
        rKeys.add(lotStr);
        rKeys.add('room-' + lotStr);
        rKeys.add('lot-' + lotStr);
      }
      recordedSoldEntries.push({ keys: rKeys, settledMs, amount: val, matched: false });

      if (settledMs) {
        const sDay = startOfDayMs(settledMs);
        if (dailyBuckets.has(sDay)) {
          const b = dailyBuckets.get(sDay);
          b.soldCount += 1;
          b.revenue += val;
        }
        if (settledMs >= currentPeriodStart && settledMs <= now) {
          currentGmvWindow += val;
        } else if (settledMs >= prevPeriodStart && settledMs < currentPeriodStart) {
          prevGmvWindow += val;
        }
      }
    }
  }

  let totalGmv = soldRooms.reduce(
    (sum, r) => sum + (Number(r.finalPrice || r.currentPrice) || 0),
    0
  );
  let soldCount = soldRooms.length;

  // Reconcile completed settlement transactions whose rooms are no longer in soldRooms
  // (e.g. legacy reset or archived rooms that still have settled ledger records).
  const ledgerOnlySales = [];
  if (Array.isArray(txs) && txs.length > 0) {
    const settledEvents = extractSettledLedgerEvents(txs);
    for (const ev of settledEvents) {
      let matchedRoomEntry = null;
      for (const entry of recordedSoldEntries) {
        if (entry.matched) continue;
        const sharesKey = hasSharedKey(ev.keys, entry.keys);
        const timeClose = ev.timestamp !== null && entry.settledMs !== null
          ? Math.abs(ev.timestamp - entry.settledMs) <= 120_000
          : true;
        if (sharesKey && (timeClose || Math.abs(ev.amount - entry.amount) < 1)) {
          matchedRoomEntry = entry;
          break;
        }
      }
      if (matchedRoomEntry) {
        matchedRoomEntry.matched = true;
        continue;
      }

      ledgerOnlySales.push(ev);
      totalGmv += ev.amount;
      soldCount += 1;

      if (ev.timestamp) {
        const sDay = startOfDayMs(ev.timestamp);
        if (dailyBuckets.has(sDay)) {
          const b = dailyBuckets.get(sDay);
          b.soldCount += 1;
          b.revenue += ev.amount;
        }
        if (ev.timestamp >= currentPeriodStart && ev.timestamp <= now) {
          currentGmvWindow += ev.amount;
        } else if (ev.timestamp >= prevPeriodStart && ev.timestamp < currentPeriodStart) {
          prevGmvWindow += ev.amount;
        }
      }
    }
  }

  // Period comparison strictly omitted when prior window has no recorded baseline
  const gmvDeltaPct = prevGmvWindow > 0
    ? Math.round(((currentGmvWindow - prevGmvWindow) / prevGmvWindow) * 100)
    : null;
  const createdDeltaPct = prevCreatedWindow > 0
    ? Math.round(((currentCreatedWindow - prevCreatedWindow) / prevCreatedWindow) * 100)
    : null;

  const totalEscrow = users.reduce((sum, u) => sum + (Number(u?.walletEscrow) || 0), 0);
  const lockedUsersCount = users.filter((u) => u && u.isLocked === true).length;
  const lockedDeposits = (deposits || []).filter((d) => d && d.status === 'LOCKED');

  // Non-zero category distribution only (sorted descending)
  const catStatsMap = new Map();
  const catNames = new Map(cats.filter(Boolean).map((c) => [c.slug, c.name || c.slug]));

  const addCategoryGmv = (slug, fallbackName, val) => {
    if (val <= 0) return;
    if (!catStatsMap.has(slug)) {
      catStatsMap.set(slug, {
        slug,
        name: catNames.get(slug) || fallbackName || 'Danh mục khác',
        gmv: 0,
        soldCount: 0,
        totalCount: roomCountByCat[slug] || 0
      });
    }
    const bucket = catStatsMap.get(slug);
    bucket.gmv += val;
    bucket.soldCount += 1;
  };

  for (const r of soldRooms) {
    const slug = r.category || 'other';
    const val = Number(r.finalPrice || r.currentPrice) || 0;
    addCategoryGmv(slug, r.categoryName || 'Danh mục khác', val);
  }

  for (const ev of ledgerOnlySales) {
    let refRoom = null;
    for (const k of ev.keys) {
      if (roomByKey.has(k)) {
        refRoom = roomByKey.get(k);
        break;
      }
    }
    const slug = refRoom?.category || 'other';
    const fallbackName = refRoom?.categoryName || 'Phiên đã lưu trữ';
    addCategoryGmv(slug, fallbackName, ev.amount);
  }

  const categoriesBreakdown = Array.from(catStatsMap.values())
    .sort((a, b) => b.gmv - a.gmv)
    .map((entry, idx) => ({
      ...entry,
      percentage: totalGmv > 0 ? (entry.gmv / totalGmv) * 100 : 0,
      color: CATEGORY_CHART_PALETTE[idx % CATEGORY_CHART_PALETTE.length]
    }));

  return {
    totalGmv,
    gmvDeltaPct,
    createdDeltaPct,
    soldCount,
    totalRooms: rooms.length,
    pendingCount,
    liveCount,
    waitingCount,
    endedCount,
    rejectedCount,
    totalUsers: users.length,
    activeUsersCount: Math.max(0, users.length - lockedUsersCount),
    lockedUsersCount,
    totalEscrow,
    lockedDepositsCount: lockedDeposits.length,
    categoriesBreakdown,
    dailyTrend
  };
}

function buildLinePoints(values, xStart, xEnd, padTop, plotH, maxVal) {
  const safeMax = Math.max(1, maxVal);
  const spanX = xEnd - xStart;
  return values.map((val, idx) => {
    const x = values.length > 1 ? xStart + (idx / (values.length - 1)) * spanX : xStart + spanX / 2;
    const y = padTop + plotH - (Math.max(0, val) / safeMax) * plotH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), val };
  });
}

function formatAxisVND(amount) {
  const val = Number(amount) || 0;
  if (val <= 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    const billions = val / 1_000_000_000;
    return `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(billions)} Tỷ`;
  }
  if (abs >= 1_000_000) {
    const millions = val / 1_000_000;
    return `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(millions)} Tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(val / 1_000)}K`;
  }
  return String(Math.round(val));
}

/**
 * Renders 2-column trends section (Area/Line Sessions + Gradient Bar Daily Revenue) + active categories,
 * or hides charts completely behind an intentional single-line empty state when no sales exist.
 */
export function buildTrendChartsMarkup(stats) {
  if (!stats || stats.totalGmv <= 0 || stats.soldCount <= 0) {
    return `
      <div class="adm-charts-empty">
        Chưa có phiên chốt. Biểu đồ sẽ hiển thị khi có giao dịch đầu tiên.
      </div>
    `;
  }

  const trend = stats.dailyTrend || [];
  const W = 420;
  const H = 186;
  const padTop = 24;
  const padBottom = 26;
  const plotH = H - padTop - padBottom;
  const baselineY = padTop + plotH;

  // Left chart: Sessions (Area + Line)
  const sessPadLeft = 34;
  const sessPadRight = 16;
  const sessXStart = sessPadLeft + 14;
  const sessXEnd = W - sessPadRight - 10;
  const maxSessions = Math.max(1, ...trend.map((d) => Math.max(d.createdCount, d.soldCount)));

  const createdPts = buildLinePoints(
    trend.map((d) => d.createdCount),
    sessXStart,
    sessXEnd,
    padTop,
    plotH,
    maxSessions
  );
  const soldPts = buildLinePoints(
    trend.map((d) => d.soldCount),
    sessXStart,
    sessXEnd,
    padTop,
    plotH,
    maxSessions
  );

  const createdPoly = createdPts.map((p) => `${p.x},${p.y}`).join(' ');
  const soldPoly = soldPts.map((p) => `${p.x},${p.y}`).join(' ');
  const soldAreaPoly = soldPts.length > 0
    ? `${soldPts[0].x},${baselineY} ${soldPoly} ${soldPts[soldPts.length - 1].x},${baselineY}`
    : '';

  const sessMidVal = maxSessions >= 2 ? Math.round(maxSessions / 2) : null;
  const sessMidY = sessMidVal !== null
    ? Number((baselineY - (sessMidVal / maxSessions) * plotH).toFixed(1))
    : Number((padTop + plotH / 2).toFixed(1));
  const sessGridLines = `
    <line x1="${sessPadLeft}" y1="${padTop}" x2="${W - sessPadRight}" y2="${padTop}" class="adm-svg-gridline adm-svg-gridline--dashed"></line>
    <text x="${sessPadLeft - 7}" y="${padTop}" text-anchor="end" dominant-baseline="middle" class="adm-svg-axis adm-svg-axis--y">${maxSessions}</text>
    <line x1="${sessPadLeft}" y1="${sessMidY}" x2="${W - sessPadRight}" y2="${sessMidY}" class="adm-svg-gridline adm-svg-gridline--dashed"></line>
    ${sessMidVal !== null ? `<text x="${sessPadLeft - 7}" y="${sessMidY}" text-anchor="end" dominant-baseline="middle" class="adm-svg-axis adm-svg-axis--y">${sessMidVal}</text>` : ''}
    <line x1="${sessPadLeft}" y1="${baselineY}" x2="${W - sessPadRight}" y2="${baselineY}" class="adm-svg-gridline"></line>
    <text x="${sessPadLeft - 7}" y="${baselineY}" text-anchor="end" dominant-baseline="middle" class="adm-svg-axis adm-svg-axis--y">0</text>
  `;

  const sessionDots = soldPts.map((p, idx) => {
    const d = trend[idx];
    const cp = createdPts[idx];
    const soldLabel = d.soldCount > 0
      ? `<text x="${p.x}" y="${Math.max(12, p.y - 10).toFixed(1)}" text-anchor="middle" class="adm-bar-val">${d.soldCount}</text>`
      : '';
    return `
      <circle cx="${cp.x}" cy="${cp.y}" r="3" class="adm-line-dot adm-line-dot--muted">
        <title>${escapeHtml(d.label)}: ${d.createdCount} phiên tạo mới</title>
      </circle>
      <circle cx="${p.x}" cy="${p.y}" r="4.2" class="adm-line-dot adm-line-dot--primary">
        <title>${escapeHtml(d.label)}: ${d.soldCount} phiên chốt thành công</title>
      </circle>
      ${soldLabel}
      <text x="${p.x}" y="${H - 6}" text-anchor="middle" class="adm-svg-axis">${escapeHtml(d.label)}</text>
    `;
  }).join('');

  // Right chart: Daily Revenue (Gradient Bar Chart + Zero-Day Stubs + Value Labels)
  const revPadLeft = 58;
  const revPadRight = 12;
  const revPlotW = W - revPadLeft - revPadRight;
  const peakRevenue = Math.max(0, ...trend.map((d) => d.revenue));
  const maxRevenue = Math.max(1, peakRevenue);
  const revMidY = Number((padTop + plotH / 2).toFixed(1));
  const revGridLines = `
    <line x1="${revPadLeft}" y1="${padTop}" x2="${W - revPadRight}" y2="${padTop}" class="adm-svg-gridline adm-svg-gridline--dashed"></line>
    <text x="${revPadLeft - 8}" y="${padTop}" text-anchor="end" dominant-baseline="middle" class="adm-svg-axis adm-svg-axis--y">${escapeHtml(peakRevenue > 0 ? formatAxisVND(peakRevenue) : '0')}</text>
    <line x1="${revPadLeft}" y1="${revMidY}" x2="${W - revPadRight}" y2="${revMidY}" class="adm-svg-gridline adm-svg-gridline--dashed"></line>
    <text x="${revPadLeft - 8}" y="${revMidY}" text-anchor="end" dominant-baseline="middle" class="adm-svg-axis adm-svg-axis--y">${escapeHtml(peakRevenue > 0 ? formatAxisVND(peakRevenue / 2) : '')}</text>
    <line x1="${revPadLeft}" y1="${baselineY}" x2="${W - revPadRight}" y2="${baselineY}" class="adm-svg-gridline"></line>
    <text x="${revPadLeft - 8}" y="${baselineY}" text-anchor="end" dominant-baseline="middle" class="adm-svg-axis adm-svg-axis--y">0</text>
  `;

  const slotW = revPlotW / Math.max(1, trend.length);
  const barW = Math.min(28, slotW * 0.56);
  const revenueBars = trend.map((d, idx) => {
    const xCenter = revPadLeft + idx * slotW + slotW / 2;
    const xLeft = (xCenter - barW / 2).toFixed(1);
    const tip = `${d.label}: ${formatCurrency(d.revenue)}`;
    if (d.revenue > 0) {
      const barH = Math.max(8, (d.revenue / maxRevenue) * plotH);
      const y = baselineY - barH;
      const valLabelY = Math.max(12, y - 7);
      return `
        <rect x="${xLeft}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="4" fill="url(#admRevBarGrad)" class="adm-rev-bar">
          <title>${escapeHtml(tip)}</title>
        </rect>
        <text x="${xCenter.toFixed(1)}" y="${valLabelY.toFixed(1)}" text-anchor="middle" class="adm-bar-val">${escapeHtml(formatAxisVND(d.revenue))}</text>
        <text x="${xCenter.toFixed(1)}" y="${H - 6}" text-anchor="middle" class="adm-svg-axis">${escapeHtml(d.label)}</text>
      `;
    }
    const stubH = 3;
    const stubY = baselineY - stubH;
    return `
      <rect x="${xLeft}" y="${stubY.toFixed(1)}" width="${barW.toFixed(1)}" height="${stubH}" rx="1.5" class="adm-rev-bar adm-rev-bar--empty">
        <title>${escapeHtml(tip)}</title>
      </rect>
      <text x="${xCenter.toFixed(1)}" y="${H - 6}" text-anchor="middle" class="adm-svg-axis">${escapeHtml(d.label)}</text>
    `;
  }).join('');

  const catRows = (stats.categoriesBreakdown || []).map((item) => {
    const pctText = `${item.percentage.toFixed(1).replace('.', ',')}%`;
    const widthPct = Math.max(4, Math.min(100, item.percentage)).toFixed(1);
    return `
      <button type="button" class="adm-cat-row-btn" data-adm-nav="adm-auctions" data-adm-category="${escapeHtml(item.slug)}">
        <div class="adm-cat-row__top">
          <span class="adm-cat-row__name-wrap">
            <span class="adm-cat-dot" style="background:${item.color};"></span>
            <span class="adm-cat-name">${escapeHtml(item.name)}</span>
          </span>
          <span class="adm-cat-metrics font-mono">
            <span class="adm-cat-amount">${escapeHtml(formatCurrency(item.gmv))}</span>
            <span class="adm-cat-pct">${pctText}</span>
          </span>
        </div>
        <div class="adm-cat-bar-track">
          <div class="adm-cat-bar-fill" style="width:${widthPct}%;background:${item.color};"></div>
        </div>
      </button>
    `;
  }).join('');

  return `
    <div class="adm-trends-grid">
      <div class="adm-trend-box">
        <div class="adm-trend-box__head">
          <div>
            <h4 class="adm-trend-box__title">
              <button type="button" class="adm-title-link" data-adm-nav="adm-auctions" data-adm-filter="ALL">Phiên tạo mới &amp; phiên chốt (7 ngày)</button>
            </h4>
          </div>
          <div class="adm-trend-legend">
            <span class="adm-legend-item"><i class="adm-legend-swatch adm-legend-swatch--muted"></i>Tạo mới</span>
            <span class="adm-legend-item"><i class="adm-legend-swatch adm-legend-swatch--primary"></i>Đã chốt</span>
          </div>
        </div>
        <svg class="adm-trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Biểu đồ phiên tạo mới và phiên chốt trong 7 ngày">
          <defs>
            <linearGradient id="admSoldAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" class="adm-area-stop--top"></stop>
              <stop offset="100%" class="adm-area-stop--bottom"></stop>
            </linearGradient>
          </defs>
          ${sessGridLines}
          ${soldAreaPoly ? `<polygon points="${soldAreaPoly}" fill="url(#admSoldAreaGrad)" class="adm-area-fill"></polygon>` : ''}
          <polyline fill="none" stroke-dasharray="4 4" points="${createdPoly}" class="adm-line adm-line--muted"></polyline>
          <polyline fill="none" points="${soldPoly}" class="adm-line adm-line--primary"></polyline>
          ${sessionDots}
        </svg>
      </div>

      <div class="adm-trend-box">
        <div class="adm-trend-box__head">
          <div>
            <h4 class="adm-trend-box__title">
              <button type="button" class="adm-title-link" data-adm-nav="adm-transactions" data-adm-filter="SETTLEMENT">Doanh thu theo ngày (7 ngày)</button>
            </h4>
          </div>
          <span class="adm-trend-peak font-mono">Đỉnh: ${escapeHtml(formatCompactVND(peakRevenue))}</span>
        </div>
        <svg class="adm-trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Biểu đồ doanh thu theo ngày">
          <defs>
            <linearGradient id="admRevBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" class="adm-bar-stop--top"></stop>
              <stop offset="100%" class="adm-bar-stop--bottom"></stop>
            </linearGradient>
          </defs>
          ${revGridLines}
          ${revenueBars}
        </svg>
      </div>
    </div>

    ${catRows ? `
      <div class="adm-cat-active-block">
        <div class="adm-cat-active-block__title">Phân bổ doanh thu theo danh mục (đang phát sinh)</div>
        <div class="adm-cat-bars">${catRows}</div>
      </div>
    ` : ''}
  `;
}

function cleanLegacyTarget(rawDetail, rooms = [], users = [], categories = []) {
  const text = String(rawDetail || '').trim();
  if (!text) return '';

  const roomMatch = text.match(/room-[\w-]+/i);
  if (roomMatch) {
    const foundRoom = rooms.find((r) => r.roomId === roomMatch[0] || r.roomPin === roomMatch[0]);
    if (foundRoom?.title) return foundRoom.title;
  }
  const userMatch = text.match(/usr-[\w-]+/i);
  if (userMatch) {
    const foundUser = users.find((u) => u.uid === userMatch[0]);
    if (foundUser?.fullName) return foundUser.fullName;
  }
  if (Array.isArray(categories) && categories.length) {
    const foundCat = categories.find((c) => c.slug === text || c.name === text);
    if (foundCat?.name) return foundCat.name;
  }

  if (/^(room|lot|usr|cat)-[\w-]+$/i.test(text)) {
    if (text.startsWith('usr-')) return 'tài khoản thành viên';
    if (text.startsWith('cat-')) return 'danh mục tài sản';
    return 'phiên đấu giá';
  }
  return text;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatAuditTimestampParts(createdAt, fallbackTimestamp) {
  const ms = parseTimestampMs(createdAt) ?? parseTimestampMs(fallbackTimestamp);
  if (ms !== null) {
    const d = new Date(ms);
    const timeText = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    const dateText = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
    return {
      ms,
      timeText,
      dateText,
      fullTime: `${timeText} ${dateText}`
    };
  }
  const fb = String(fallbackTimestamp || '—').trim();
  return { ms: null, timeText: fb, dateText: '', fullTime: fb };
}

/**
 * Formats an audit log timestamp strictly as "HH:mm:ss DD/MM/YYYY" for tabular alignment.
 */
export function formatAuditTimestamp(createdAt, fallbackTimestamp) {
  return formatAuditTimestampParts(createdAt, fallbackTimestamp).fullTime;
}

function stripWrappedQuotes(str) {
  const s = String(str || '').trim();
  if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith('“') && s.endsWith('”')))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function extractLeadingVerbTarget(detailRaw) {
  const raw = String(detailRaw || '').trim();
  if (!raw || raw === 'Thao tác hệ thống') return '';

  // Remove redundant leading actor/verb prefix stored by legacy logs
  const stripped = raw
    .replace(/^(?:đã\s+)?(?:xóa vĩnh viễn|xóa|tạo|duyệt|từ chối|mở sàn|chốt|hủy|tái niêm yết|ký quỹ tham gia|nộp tiền ký quỹ cho|đặt giá cho|thêm|cập nhật trạng thái|tất toán)\s+(?:phiên đấu giá|phiên|danh mục tài sản|danh mục|tài khoản)?\s*/i, '')
    .trim();

  if (!stripped || /^phiên(?:\s+đấu giá)?$/i.test(stripped) || /^danh mục(?:\s+tài sản)?$/i.test(stripped)) {
    return '';
  }
  return stripped;
}

function resolveAuditActor(log, users = []) {
  const rawActor = String(log?.actor || 'Hệ thống').trim();
  const paddleMatch = rawActor.match(/#([A-Z0-9-]+)/i);
  const paddleTag = paddleMatch ? `#${paddleMatch[1]}` : '';
  const cleanName = rawActor.replace(/\s*\(#[^)]+\)\s*/g, '').trim() || 'Hệ thống';

  if (/^hệ thống$|^system$/i.test(cleanName)) {
    return { name: 'Hệ thống', role: 'SYSTEM', isAdmin: false };
  }

  const matchedUser = users.find((u) => (
    (log?.actorUid && u.uid === log.actorUid) ||
    (paddleTag && u.paddleId === paddleTag) ||
    u.fullName === cleanName
  ));

  const isAdmin = Boolean(
    matchedUser?.isAdmin ||
    cleanName === 'Quản trị viên' ||
    cleanName === 'Quản Trị Viên' ||
    /^admin$/i.test(cleanName)
  );
  return {
    name: matchedUser?.fullName || cleanName,
    role: isAdmin ? 'ADMIN' : 'USER',
    isAdmin
  };
}

/**
 * Resolves consistent Vietnamese action label, semantic tone & action group (never raw JS function names).
 */
export function resolveAuditActionMeta(actionRaw, detailRaw = '') {
  const action = String(actionRaw || '');
  const mapped = AUDIT_ACTION_META[action];
  if (action === 'toggleUserLock' || action === 'TOGGLE_USER_LOCK') {
    const isUnlock = /mở khóa/i.test(String(detailRaw || ''));
    return {
      label: isUnlock ? 'Mở khóa tài khoản' : 'Khóa tài khoản',
      tone: isUnlock ? 'success' : 'danger',
      category: 'user',
      group: 'GOVERNANCE',
      adminOnly: true,
      isTechnical: false
    };
  }
  if (mapped) return mapped;

  const isTech = TECHNICAL_AUDIT_ACTIONS.has(action);
  return {
    label: 'Hoạt động hệ thống',
    tone: 'neutral',
    category: 'system',
    group: 'GOVERNANCE',
    adminOnly: false,
    isTechnical: isTech
  };
}

function formatAuditObjectInfo(log, meta, { rooms = [], users = [], categories = [] } = {}) {
  const action = String(log?.action || '');
  const rawDetail = String(log?.detail || '').trim();
  const explicitTitle = String(log?.targetTitle || '').trim();
  const explicitId = String(log?.targetId || '').trim();

  const roomById = rooms.find((r) => (
    (explicitId && (r.roomId === explicitId || r.roomPin === explicitId)) ||
    (explicitTitle && r.title === explicitTitle)
  ));
  const pinFromDetail = rawDetail.match(/#(\d{4,})/)?.[1] || '';
  const pin = String(log?.targetPin || roomById?.roomPin || pinFromDetail || '').trim();
  const roomRefId = pin ? `#${pin}` : (/^room-[\w-]+$/i.test(explicitId) ? explicitId : '');

  if (meta.category === 'notification') {
    const notifMatch = rawDetail.match(/(notif-[\w-]+)/i) || explicitId.match(/(notif-[\w-]+)/i);
    const notifCode = notifMatch ? notifMatch[1] : '';
    const shortNotifId = notifCode ? (notifCode.length > 14 ? `${notifCode.slice(0, 6)}...${notifCode.slice(-6)}` : notifCode) : '';
    if (action === 'markNotifsAsRead') {
      return {
        objectType: 'Thông báo',
        objectName: 'Toàn bộ thông báo hệ thống',
        objectId: '',
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: 'Đã đọc toàn bộ thông báo hệ thống'
      };
    }
    if (action === 'clearNotifications') {
      return {
        objectType: 'Thông báo',
        objectName: 'Lịch sử thông báo',
        objectId: '',
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: 'Đã xóa lịch sử thông báo'
      };
    }
    return {
      objectType: 'Thông báo',
      objectName: explicitTitle || 'Thông báo hệ thống',
      objectId: shortNotifId,
      objectMeta: '',
      objectFallback: 'Không có đối tượng liên quan',
      detailText: explicitTitle
        ? `Thông báo "${explicitTitle}"`
        : (shortNotifId ? `Thông báo hệ thống (${shortNotifId})` : 'Thông báo hệ thống')
    };
  }

  if (meta.category === 'category') {
    let catName = explicitTitle;
    let catSlug = explicitId && !/^cat-[\w-]+$/i.test(explicitId) ? explicitId : '';
    if (!catName) {
      const cleaned = stripWrappedQuotes(extractLeadingVerbTarget(rawDetail));
      const matchedCat = categories.find((c) => c.slug === cleaned || c.name === cleaned);
      catName = matchedCat?.name || cleaned;
      if (!catSlug && matchedCat?.slug) catSlug = matchedCat.slug;
    } else if (!catSlug) {
      const matchedCat = categories.find((c) => c.name === catName);
      if (matchedCat?.slug) catSlug = matchedCat.slug;
    }

    if (catName && !/^cat-[\w-]+$/i.test(catName)) {
      return {
        objectType: 'Danh mục',
        objectName: catName,
        objectId: catSlug,
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: `Danh mục "${catName}"`
      };
    }
    return {
      objectType: 'Danh mục',
      objectName: '',
      objectId: catSlug,
      objectMeta: '',
      objectFallback: 'Không có đối tượng liên quan',
      detailText: action === 'deleteCategory' ? 'Danh mục đã xóa khỏi hệ thống' : 'Danh mục mới trên hệ thống'
    };
  }

  if (meta.category === 'room') {
    let reason = String(log?.reason || '').trim();
    let workingDetail = rawDetail;
    const reasonMatch = rawDetail.match(/\(([^()]+)\)\s*$/);
    if ((action === 'rejectRoom' || action === 'REJECT_ROOM' || action === 'cancelAuction' || action === 'AUCTION_CANCELLED') && reasonMatch && !/^#\d+$/.test(reasonMatch[1])) {
      if (!reason) reason = reasonMatch[1].trim();
      workingDetail = rawDetail.slice(0, reasonMatch.index).trim();
    }

    let roomTitle = explicitTitle && !/^room-[\w-]+$/i.test(explicitTitle) ? explicitTitle : '';
    if (!roomTitle && roomById?.title) roomTitle = roomById.title;
    if (!roomTitle) {
      const fromId = cleanLegacyTarget(workingDetail, rooms, users, categories);
      const extracted = stripWrappedQuotes(extractLeadingVerbTarget(fromId));
      if (extracted && !/^(room|lot)-[\w-]+$/i.test(extracted) && !/^phiên đấu giá$/i.test(extracted)) {
        roomTitle = extracted;
      }
    }

    const metaParts = [];
    if (Number(log?.amount) > 0) metaParts.push(formatCurrency(log.amount));
    if (reason) metaParts.push(`Lý do: ${reason}`);
    const objectMeta = metaParts.join(' • ');

    const detailSuffixParts = [];
    if (pin) detailSuffixParts.push(`(#${pin})`);
    if (objectMeta) detailSuffixParts.push(objectMeta);
    const detailSuffix = detailSuffixParts.length ? ` ${detailSuffixParts.join(' • ')}` : '';

    if (roomTitle) {
      return {
        objectType: 'Phiên đấu giá',
        objectName: roomTitle,
        objectId: roomRefId,
        objectMeta,
        objectFallback: 'Không có đối tượng liên quan',
        detailText: `Phiên "${roomTitle}"${detailSuffix}`
      };
    }
    return {
      objectType: 'Phiên đấu giá',
      objectName: '',
      objectId: roomRefId,
      objectMeta,
      objectFallback: 'Không có đối tượng liên quan',
      detailText: (action === 'deleteRoom' || action === 'ROOM_DELETED' ? 'Phiên đấu giá đã xóa' : 'Phiên đấu giá trên sàn') + detailSuffix
    };
  }

  if (meta.category === 'user') {
    const userName = explicitTitle && !/^usr-[\w-]+$/i.test(explicitTitle)
      ? explicitTitle
      : stripWrappedQuotes(extractLeadingVerbTarget(cleanLegacyTarget(rawDetail, rooms, users, categories)));
    const matchedUser = users.find((u) => u.uid === explicitId || (userName && u.fullName === userName));
    const realUserId = matchedUser?.paddleId || (/^usr-[\w-]+$/i.test(explicitId) ? explicitId : '');

    if (action === 'toggleUserLock' || action === 'TOGGLE_USER_LOCK') {
      const explicitReason = String(log?.reason || '').trim();
      const parenReasonMatch = !explicitReason ? rawDetail.match(/\(([^()]+)\)\s*$/) : null;
      const reasonText = explicitReason || (parenReasonMatch ? parenReasonMatch[1].trim() : '');
      const lockMeta = reasonText ? `Lý do: ${reasonText}` : '';
      return {
        objectType: 'Tài khoản',
        objectName: userName || '',
        objectId: log?.targetPaddleId || realUserId,
        objectMeta: lockMeta,
        objectFallback: 'Không có đối tượng liên quan',
        detailText: userName
          ? `Tài khoản "${userName}"${lockMeta ? ` (${lockMeta})` : ''}`
          : 'Tài khoản thành viên'
      };
    }
    return {
      objectType: 'Hồ sơ tài khoản',
      objectName: userName && userName !== 'Thao tác hệ thống' ? userName : '',
      objectId: realUserId,
      objectMeta: '',
      objectFallback: 'Không có đối tượng liên quan',
      detailText: userName && userName !== 'Thao tác hệ thống' ? userName : 'Thông tin hồ sơ cá nhân'
    };
  }

  if (meta.category === 'wallet') {
    const amountStr = Number(log?.amount) > 0 ? formatCurrency(log.amount) : '';
    return {
      objectType: 'Ví ký quỹ',
      objectName: amountStr || 'Ví cá nhân',
      objectId: '',
      objectMeta: '',
      objectFallback: 'Không có đối tượng liên quan',
      detailText: amountStr ? `Số tiền nạp: ${amountStr}` : 'Ví ký quỹ cá nhân'
    };
  }

  if (meta.category === 'auth') {
    const matchedUser = users.find((u) => u.uid === explicitId || (explicitTitle && u.fullName === explicitTitle));
    const paddleCode = String(log?.targetPaddleId || matchedUser?.paddleId || '').trim();
    if (action === 'USER_REGISTER' || action === 'register') {
      const regName = explicitTitle || matchedUser?.fullName || stripWrappedQuotes(extractLeadingVerbTarget(rawDetail)) || 'Thành viên mới';
      return {
        objectType: 'Tài khoản',
        objectName: regName,
        objectId: paddleCode,
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: `Tài khoản "${regName}"${paddleCode ? ` (${paddleCode})` : ''}`
      };
    }
    if (action === 'ADMIN_LOGIN') {
      return {
        objectType: 'Quản trị',
        objectName: 'Đăng nhập bảng điều khiển Admin',
        objectId: paddleCode,
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: 'Đăng nhập bảng điều khiển Admin'
      };
    }
    if (action === 'USER_LOGIN' || action === 'login') {
      const loginName = explicitTitle || matchedUser?.fullName || stripWrappedQuotes(extractLeadingVerbTarget(rawDetail)) || 'Thành viên';
      return {
        objectType: 'Tài khoản',
        objectName: loginName,
        objectId: paddleCode,
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: `Tài khoản "${loginName}"${paddleCode ? ` (${paddleCode})` : ''}`
      };
    }
    if (action === 'USER_LOGOUT' || action === 'logout') {
      const logoutName = explicitTitle || matchedUser?.fullName || stripWrappedQuotes(extractLeadingVerbTarget(rawDetail)) || 'Thành viên';
      return {
        objectType: 'Tài khoản',
        objectName: logoutName,
        objectId: paddleCode,
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: `Tài khoản "${logoutName}"${paddleCode ? ` (${paddleCode})` : ''}`
      };
    }
    if (action === 'AUTH_SECURITY') {
      const cleanSec = rawDetail || 'Cập nhật bảo mật mật khẩu';
      return {
        objectType: 'Bảo mật',
        objectName: cleanSec,
        objectId: '',
        objectMeta: '',
        objectFallback: 'Không có đối tượng liên quan',
        detailText: cleanSec
      };
    }
    return {
      objectType: 'Phiên truy cập',
      objectName: action === 'logout' ? 'Kết thúc phiên đăng nhập' : 'Đăng nhập tài khoản',
      objectId: '',
      objectMeta: '',
      objectFallback: 'Không có đối tượng liên quan',
      detailText: action === 'logout' ? 'Kết thúc phiên truy cập' : 'Phiên đăng nhập tài khoản'
    };
  }

  const fallback = extractLeadingVerbTarget(rawDetail) || rawDetail;
  const meaningful = fallback && fallback !== 'Thao tác hệ thống' ? fallback : '';
  return {
    objectType: meaningful ? 'Hệ thống' : '',
    objectName: meaningful,
    objectId: '',
    objectMeta: '',
    objectFallback: 'Không có đối tượng liên quan',
    detailText: meaningful || meta.label
  };
}

function normalizeSearchToken(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Produces normalized, structured audit entries with separated Action & Object columns,
 * consistent DD/MM/YYYY timestamps, and real-data scope classification.
 */
export function formatAuditTableEntries(logs = [], { rooms = [], users = [], categories = [], includeTechnical = true } = {}) {
  const entries = [];
  const seenRecent = new Set();

  for (const log of logs) {
    if (!log) continue;
    const action = String(log.action || '');
    const meta = resolveAuditActionMeta(action, log.detail);
    const isTechnical = log.isTechnical === true || meta.isTechnical || TECHNICAL_AUDIT_ACTIONS.has(action);
    if (!includeTechnical && isTechnical) continue;

    const actor = resolveAuditActor(log, users);
    const obj = formatAuditObjectInfo(log, meta, { rooms, users, categories });
    const ts = formatAuditTimestampParts(log.createdAt, log.timestamp);
    const scope = (meta.adminOnly || actor.isAdmin) ? 'ADMIN' : 'USER';

    const targetKey = log.targetId || obj.objectId || obj.objectName || obj.detailText;
    const timeBucket = Math.floor((ts.ms || 0) / 3000);
    const dedupeKey = `${meta.label}|${targetKey}|${actor.name}|${timeBucket}`;
    if (seenRecent.has(dedupeKey)) continue;
    seenRecent.add(dedupeKey);

    const searchBlob = normalizeSearchToken([
      actor.name,
      actor.role,
      meta.label,
      obj.objectType,
      obj.objectName,
      obj.objectId,
      obj.objectMeta,
      obj.detailText
    ].filter(Boolean).join(' '));

    entries.push({
      id: log.id || String(entries.length),
      timestampMs: ts.ms ?? 0,
      timeText: ts.timeText,
      dateText: ts.dateText,
      fullTime: ts.fullTime,
      action,
      actionLabel: meta.label,
      actionGroup: meta.group || 'OTHER',
      tone: meta.tone,
      scope,
      isTechnical,
      objectType: obj.objectType,
      objectName: obj.objectName,
      objectId: obj.objectId,
      objectMeta: obj.objectMeta,
      objectFallback: obj.objectFallback,
      detailText: obj.detailText,
      actorName: actor.name,
      actorRole: actor.role,
      isActorAdmin: actor.isAdmin,
      searchBlob
    });
  }

  // Sort newest first by parsed timestamp
  entries.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  return entries;
}

function parseVietnamDateBoundary(dateStr, endOfDay = false) {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d] = m;
  // Consistent Asia/Ho_Chi_Minh (+07:00) boundary
  const iso = `${y}-${mo}-${d}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+07:00`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function getVietnamStartOfTodayMs(now = Date.now()) {
  const vnOffsetMs = 7 * 3600_000;
  const vnDate = new Date(now + vnOffsetMs);
  const yyyy = vnDate.getUTCFullYear();
  const mm = pad2(vnDate.getUTCMonth() + 1);
  const dd = pad2(vnDate.getUTCDate());
  return Date.parse(`${yyyy}-${mm}-${dd}T00:00:00.000+07:00`);
}

/**
 * Applies scope tab, search, action group, actor, date range, and pagination over real audit entries.
 */
export function queryAuditLogEntries(entries = [], filters = {}) {
  const scope = filters.scope || 'ALL';
  const search = String(filters.search || '').trim();
  const searchNorm = normalizeSearchToken(search);
  const actionGroup = filters.actionGroup || 'ALL';
  const actor = filters.actor || 'ALL';
  const dateRange = filters.dateRange || 'ALL';
  const dateFrom = String(filters.dateFrom || '').trim();
  const dateTo = String(filters.dateTo || '').trim();
  const pageSize = [10, 20, 50].includes(Number(filters.pageSize)) ? Number(filters.pageSize) : 10;
  const now = typeof filters.now === 'number' ? filters.now : Date.now();

  let minMs = null;
  let maxMs = null;
  if (dateRange === 'TODAY') {
    minMs = getVietnamStartOfTodayMs(now);
    maxMs = minMs + DAY_MS - 1;
  } else if (dateRange === '7D') {
    minMs = getVietnamStartOfTodayMs(now) - 6 * DAY_MS;
    maxMs = now + DAY_MS;
  } else if (dateRange === '30D') {
    minMs = getVietnamStartOfTodayMs(now) - 29 * DAY_MS;
    maxMs = now + DAY_MS;
  } else if (dateRange === 'CUSTOM') {
    minMs = parseVietnamDateBoundary(dateFrom, false);
    maxMs = parseVietnamDateBoundary(dateTo, true);
  }

  // Build real dynamic actor & group facets from all entries
  const actorMap = new Map();
  const presentGroups = new Set();
  for (const e of entries) {
    if (e.actorName && !actorMap.has(e.actorName)) {
      actorMap.set(e.actorName, { name: e.actorName, role: e.actorRole, isAdmin: e.isActorAdmin });
    }
    if (e.actionGroup) presentGroups.add(e.actionGroup);
  }

  const filtered = entries.filter((entry) => {
    if (scope !== 'ALL' && entry.scope !== scope) return false;
    if (actionGroup !== 'ALL' && entry.actionGroup !== actionGroup) return false;
    if (actor !== 'ALL' && entry.actorName !== actor) return false;
    if (minMs !== null && (!entry.timestampMs || entry.timestampMs < minMs)) return false;
    if (maxMs !== null && (!entry.timestampMs || entry.timestampMs > maxMs)) return false;
    if (searchNorm && !entry.searchBlob.includes(searchNorm)) return false;
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const requestedPage = Math.max(1, Math.floor(Number(filters.page) || 1));
  const page = Math.min(requestedPage, totalPages);
  const startOffset = (page - 1) * pageSize;
  const items = filtered.slice(startOffset, startOffset + pageSize);
  const startIndex = total > 0 ? startOffset + 1 : 0;
  const endIndex = total > 0 ? Math.min(total, startOffset + items.length) : 0;

  const activeFilterChips = [];
  if (scope !== 'ALL') {
    activeFilterChips.push({
      key: 'scope',
      label: scope === 'ADMIN' ? 'Phạm vi: Quản trị' : 'Phạm vi: Người dùng'
    });
  }
  if (search) {
    activeFilterChips.push({ key: 'search', label: `Từ khóa: "${search}"` });
  }
  if (actionGroup !== 'ALL') {
    activeFilterChips.push({
      key: 'actionGroup',
      label: `Loại: ${AUDIT_ACTION_GROUP_LABELS[actionGroup] || actionGroup}`
    });
  }
  if (actor !== 'ALL') {
    activeFilterChips.push({ key: 'actor', label: `Người thực hiện: ${actor}` });
  }
  if (dateRange !== 'ALL') {
    let rangeText = AUDIT_DATE_RANGE_LABELS[dateRange] || dateRange;
    if (dateRange === 'CUSTOM') {
      const fromLbl = dateFrom ? dateFrom.split('-').reverse().join('/') : '...';
      const toLbl = dateTo ? dateTo.split('-').reverse().join('/') : '...';
      rangeText = `${fromLbl} – ${toLbl}`;
    }
    activeFilterChips.push({ key: 'dateRange', label: `Thời gian: ${rangeText}` });
  }

  return {
    items,
    total,
    totalAll: entries.length,
    page,
    pageSize,
    totalPages,
    startIndex,
    endIndex,
    hasActiveFilters: activeFilterChips.length > 0,
    activeFilterChips,
    actors: Array.from(actorMap.values()),
    presentGroups: Array.from(presentGroups)
  };
}

/**
 * Formats system audit logs into natural Vietnamese sentences:
 * "[Actor] đã [action] [object]" and hides internal/technical noise on Dashboard.
 */
export function formatHumanActivityLogs(logs = [], { rooms = [], users = [], now = Date.now(), includeTechnical = false } = {}) {
  const results = [];
  const seenRecent = new Set();

  for (const log of logs) {
    if (!log) continue;
    const action = String(log.action || '');
    const isTechnical = log.isTechnical === true || TECHNICAL_AUDIT_ACTIONS.has(action);
    if (!includeTechnical && isTechnical) continue;

    const actorClean = String(log.actor || 'Hệ thống')
      .replace(/\s*\(#[^)]+\)\s*/g, '')
      .trim() || 'Quản trị viên';

    const mapping = ACTION_HUMAN_MAP[action];
    let sentence = '';
    let kind = mapping?.kind || 'info';
    let danger = Boolean(mapping?.danger);

    const detailRaw = String(log.detail || '').trim();
    const startsWithVerb = /^đã\s/i.test(detailRaw);

    if (startsWithVerb) {
      const cleanedTarget = cleanLegacyTarget(detailRaw, rooms, users)
        .replace(/^Đã\s+/g, 'đã ')
        .replace(/\bphiên\s+phiên\s+đấu giá\b/gi, 'phiên đấu giá');
      sentence = `${actorClean} ${cleanedTarget}`;
    } else if (action === 'toggleUserLock' || action === 'TOGGLE_USER_LOCK') {
      const isUnlock = /mở khóa/i.test(detailRaw);
      const target = log.targetTitle || cleanLegacyTarget(detailRaw.replace(/^(Mở\s+)?[Kk]hóa tài khoản\s*/i, ''), rooms, users);
      sentence = target
        ? `${actorClean} đã ${isUnlock ? 'mở khóa' : 'khóa'} tài khoản "${target}"`
        : `${actorClean} đã ${isUnlock ? 'mở khóa' : 'khóa'} một tài khoản`;
      danger = !isUnlock;
    } else if (mapping) {
      const target = log.targetTitle && !/^room-[\w-]+$/i.test(log.targetTitle)
        ? `"${log.targetTitle}"`
        : (() => {
            const cleaned = cleanLegacyTarget(detailRaw, rooms, users);
            if (!cleaned) return '';
            if (/^phiên đấu giá$/i.test(cleaned)) return '';
            if (/^(phiên|tài khoản|danh mục)\s/i.test(cleaned)) return cleaned;
            return `"${cleaned}"`;
          })();
      if (target) {
        sentence = `${actorClean} ${mapping.verb} ${target}`;
      } else {
        const genericVerb = /\b(phiên|danh mục|tài khoản)$/i.test(mapping.verb)
          ? mapping.verb
          : `${mapping.verb}`;
        sentence = `${actorClean} ${genericVerb}`;
      }
    } else {
      const cleaned = cleanLegacyTarget(detailRaw, rooms, users) || 'đã thực hiện cập nhật trên hệ thống';
      sentence = `${actorClean} ${/^đã\s/i.test(cleaned) ? cleaned.replace(/^Đã\s+/, 'đã ') : 'đã cập nhật: ' + cleaned}`;
    }

    const dedupeKey = `${sentence}|${Math.floor((parseTimestampMs(log.createdAt || log.timestamp) || 0) / 3000)}`;
    if (seenRecent.has(dedupeKey)) continue;
    seenRecent.add(dedupeKey);

    results.push({
      id: log.id || String(results.length),
      sentence,
      kind,
      danger,
      isTechnical,
      relativeTime: formatRelativeTimeVi(log.createdAt || log.timestamp, now),
      fullTime: formatAuditTimestamp(log.createdAt, log.timestamp)
    });
  }

  return results;
}

// Keep buildCategoryDonutMarkup exported only as an alias guard if anything external checks it cleanly
export function buildCategoryDonutMarkup(categoriesBreakdown, totalGmv) {
  return totalGmv > 0 ? buildTrendChartsMarkup({ totalGmv, soldCount: 1, dailyTrend: [], categoriesBreakdown }) : buildTrendChartsMarkup({ totalGmv: 0, soldCount: 0 });
}
