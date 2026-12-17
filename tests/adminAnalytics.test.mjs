import assert from 'node:assert/strict';

const data = new Map();
globalThis.localStorage = {
  getItem: (key) => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, String(value)),
  removeItem: (key) => data.delete(key)
};
globalThis.window = { addEventListener() {}, dispatchEvent() {} };

const { AureliaApp: store } = await import('../src/js/core/state.js');
const { getLotStatus } = await import('../src/js/core/utils.js');
const {
  formatCompactVND,
  formatRelativeTimeVi,
  computeDashboardAlerts,
  computeAdminAnalytics,
  computeTransactionLedgerSummary,
  buildTrendChartsMarkup,
  formatHumanActivityLogs,
  formatAuditTimestamp,
  formatAuditTableEntries,
  queryAuditLogEntries
} = await import('../src/js/core/adminAnalytics.js');

// 1. Compact VND & Relative Vietnamese time
assert.equal(formatCompactVND(283_185_000_000), '283,19 Tỷ ₫');
assert.equal(formatCompactVND(8_500_000_000), '8,5 Tỷ ₫');
assert.equal(formatCompactVND(15_400_000), '15,4 Tr ₫');
assert.equal(formatCompactVND(500_000), '500.000 ₫');
assert.equal(formatCompactVND(0), '0 ₫');

const now = Date.UTC(2026, 11, 9, 12, 0, 0);
assert.equal(formatRelativeTimeVi(now - 20_000, now), 'Vừa xong');
assert.equal(formatRelativeTimeVi(now - 5 * 60_000, now), '5 phút trước');
assert.equal(formatRelativeTimeVi(now - 2 * 3600_000, now), '2 giờ trước');

// 2. Reactive calculation directly from live store state
const admin = store.getUser('usr-thang-6651');
assert.equal(store.login(admin.email, 'admin').success, true);

const readLiveAnalytics = () => computeAdminAnalytics({
  rooms: store.getRooms(),
  users: store.getUsers(),
  cats: store.getCategories(),
  deposits: store.getDeposits(),
  getLotStatus
});

const before = readLiveAnalytics();
assert.ok(before.totalRooms > 0);
assert.equal(before.totalUsers, store.getUsers().length);

// Non-zero categories only in breakdown (no "0 đ / 0%" category noise)
assert.ok(before.categoriesBreakdown.every((c) => c.gmv > 0));

// Create & delete room -> updates totalRooms, waitingCount, and stores object title in human audit log
const { room: created } = store.createRoom({
  title: 'Test Patek Analytics',
  category: 'watches',
  categoryName: 'Đồng hồ Cơ Thụy Sĩ',
  startPrice: 2_000_000_000,
  stepPrice: 100_000_000
});
const afterCreate = readLiveAnalytics();
assert.equal(afterCreate.totalRooms, before.totalRooms + 1);
assert.equal(afterCreate.waitingCount, before.waitingCount + 1);

const logsBeforeDelete = store.getAuditLogs().length;
assert.equal(store.deleteRoom(created.roomId), true);
const afterDelete = readLiveAnalytics();
assert.equal(afterDelete.totalRooms, before.totalRooms);
assert.equal(afterDelete.waitingCount, before.waitingCount);
assert.equal(store.getAuditLogs().length, logsBeforeDelete + 1);
assert.equal(store.getAuditLogs()[0].action, 'ROOM_DELETED');
assert.equal(store.getAuditLogs()[0].targetTitle, 'Test Patek Analytics');

// Settling a sold room increases totalGmv & art category share; deleting it reverses both
store.register('Khách Kiểm Thử', 'analytics-bidder@example.test', 'pass123', 10_000_000_000);
store.login(admin.email, 'admin');
const { room: soldTarget } = store.createRoom({
  title: 'Monet Analytics Canvas',
  category: 'art',
  categoryName: 'Tranh Nghệ thuật',
  startPrice: 1_000_000_000,
  stepPrice: 200_000_000
});
store.login('analytics-bidder@example.test', 'pass123');
assert.equal(store.depositEscrow(soldTarget.roomId).success, true);

const afterDeposit = readLiveAnalytics();
assert.equal(afterDeposit.lockedDepositsCount, before.lockedDepositsCount + 1);
assert.ok(afterDeposit.totalEscrow > before.totalEscrow);

store.login(admin.email, 'admin');
assert.equal(store.startAuction(soldTarget.roomId).status, 'LIVE');
store.login('analytics-bidder@example.test', 'pass123');
assert.equal(store.placeBid(soldTarget.roomId, 1_400_000_000).success, true);
store.login(admin.email, 'admin');
assert.equal(store.settleAuction(soldTarget.roomId).finalPrice, 1_400_000_000);

const afterSettle = readLiveAnalytics();
assert.equal(afterSettle.soldCount, before.soldCount + 1);
assert.equal(afterSettle.totalGmv, before.totalGmv + 1_400_000_000);
const artCatAfterSettle = afterSettle.categoriesBreakdown.find((c) => c.slug === 'art');
const artCatBefore = before.categoriesBreakdown.find((c) => c.slug === 'art');
assert.equal(artCatAfterSettle.gmv, (artCatBefore?.gmv || 0) + 1_400_000_000);
const totalPct = afterSettle.categoriesBreakdown.reduce((s, c) => s + c.percentage, 0);
assert.ok(Math.abs(totalPct - 100) < 0.01);

assert.equal(store.deleteRoom(soldTarget.roomId), true);
const afterDeleteSold = readLiveAnalytics();
assert.equal(afterDeleteSold.totalRooms, before.totalRooms);
assert.equal(afterDeleteSold.soldCount, before.soldCount);
assert.equal(afterDeleteSold.totalGmv, before.totalGmv);

// 3. Period comparison (omitted when prior period empty; calculated when prior period exists)
const noPriorStats = computeAdminAnalytics({
  rooms: [{ roomId: 'r1', status: 'ENDED', settleOutcome: 'SOLD', finalPrice: 500_000_000, settledAt: new Date(now).toISOString(), createdAt: new Date(now).toISOString() }],
  users: [],
  cats: [],
  deposits: [],
  now,
  getLotStatus
});
assert.equal(noPriorStats.gmvDeltaPct, null);
assert.equal(noPriorStats.createdDeltaPct, null);

const withPriorStats = computeAdminAnalytics({
  rooms: [
    { roomId: 'r-prev', status: 'ENDED', settleOutcome: 'SOLD', finalPrice: 1_000_000_000, settledAt: new Date(now - 9 * 86_400_000).toISOString(), createdAt: new Date(now - 9 * 86_400_000).toISOString() },
    { roomId: 'r-curr', status: 'ENDED', settleOutcome: 'SOLD', finalPrice: 1_500_000_000, settledAt: new Date(now - 86_400_000).toISOString(), createdAt: new Date(now - 86_400_000).toISOString() }
  ],
  users: [],
  cats: [],
  deposits: [],
  now,
  getLotStatus
});
assert.equal(withPriorStats.gmvDeltaPct, 50);
assert.equal(withPriorStats.createdDeltaPct, 0);

// 4. Empty state vs Populated trend charts
const empty = computeAdminAnalytics({ rooms: [], users: [], cats: store.getCategories(), deposits: [], getLotStatus });
assert.equal(empty.totalGmv, 0);
assert.equal(empty.categoriesBreakdown.length, 0);
const emptyChartHtml = buildTrendChartsMarkup(empty);
assert.ok(emptyChartHtml.includes('Chưa có phiên chốt. Biểu đồ sẽ hiển thị khi có giao dịch đầu tiên.'));
assert.equal(emptyChartHtml.includes('<svg'), false);

const liveChartHtml = buildTrendChartsMarkup(afterSettle);
assert.ok(liveChartHtml.includes('<svg'));
assert.ok(liveChartHtml.includes('Phiên tạo mới'));
assert.ok(liveChartHtml.includes('Doanh thu theo ngày'));

// 5. Alerts computation & ordering (high urgency first, excludes zero counts)
const sampleAlerts = computeDashboardAlerts({
  rooms: [
    { roomId: 'w1', status: 'WAITING', scheduledStartTime: new Date(now + 10 * 60_000).toISOString() },
    { roomId: 'p1', status: 'PENDING_APPROVAL' },
    { roomId: 'r1', status: 'REJECTED', rejectionReason: 'Thiếu giấy tờ' }
  ],
  txs: [{ id: 't1', status: 'FAILED', amount: 100000 }],
  deposits: [],
  now,
  getLotStatus
});
assert.equal(sampleAlerts.length, 5);
assert.equal(sampleAlerts[0].severity, 'high');
assert.equal(sampleAlerts[sampleAlerts.length - 1].type, 'waiting_rooms');
assert.deepEqual(computeDashboardAlerts({ rooms: [], txs: [], deposits: [], now, getLotStatus }), []);

// 6. Human-readable Vietnamese logs + technical filtering + XSS guard
const formattedLogs = formatHumanActivityLogs([
  { id: '1', action: 'markNotifsAsRead', detail: '', actor: 'Phạm Ngọc Thắng', createdAt: now - 10_000 },
  { id: '2', action: 'createRoom', detail: '', targetTitle: 'Rolex Cosmograph Daytona', actor: 'Phạm Ngọc Thắng (#PD-6651)', createdAt: now - 60_000 },
  { id: '3', action: 'deleteRoom', detail: 'room-17961234', actor: 'Phạm Ngọc Thắng', createdAt: now - 120_000 }
], { rooms: [{ roomId: 'room-17961234', title: 'Patek Philippe Nautilus' }], users: [], now, includeTechnical: false });

assert.equal(formattedLogs.length, 2);
assert.equal(formattedLogs[0].sentence, 'Phạm Ngọc Thắng đã tạo phiên "Rolex Cosmograph Daytona"');
assert.equal(formattedLogs[1].sentence, 'Phạm Ngọc Thắng đã xóa phiên "Patek Philippe Nautilus"');
assert.equal(formattedLogs[1].danger, true);
assert.equal(formattedLogs.some((l) => l.sentence.includes('markNotifsAsRead') || l.sentence.includes('room-17961234')), false);

const withTechLogs = formatHumanActivityLogs([
  { id: '1', action: 'markNotifsAsRead', detail: '', actor: 'Phạm Ngọc Thắng', createdAt: now - 10_000 }
], { rooms: [], users: [], now, includeTechnical: true });
assert.equal(withTechLogs.length, 1);

// Legacy deleted room no longer in DB must NOT produce "đã xóa phiên phiên đấu giá"
const deletedLegacySentence = formatHumanActivityLogs([
  { id: 'leg-1', action: 'deleteRoom', detail: 'room-missing-999', actor: 'Phạm Ngọc Thắng', createdAt: now - 5_000 }
], { rooms: [], users: [], now, includeTechnical: false });
assert.equal(deletedLegacySentence[0].sentence, 'Phạm Ngọc Thắng đã xóa phiên');

// 7. Unified Audit Table entries & consistent HH:mm:ss DD/MM/YYYY formatting
const formattedTs = formatAuditTimestamp(new Date(2026, 11, 9, 21, 7, 18).getTime());
assert.equal(formattedTs, '21:07:18 09/12/2026');

const sampleUsers = [
  { uid: 'usr-thang-6651', fullName: 'Phạm Ngọc Thắng', paddleId: '#PD-6651', isAdmin: true },
  { uid: 'usr-khoi', fullName: 'Trần Khôi', paddleId: '#PD-2160', isAdmin: false }
];
const sampleRooms = [
  { roomId: 'r-porsche', roomPin: '911300', title: 'Porsche 911 GT3 RS Weissach Package 2024' }
];
const mixedAuditLogs = [
  { id: 'a1', action: 'markNotifsAsRead', detail: 'Thao tác hệ thống', actor: 'Phạm Ngọc Thắng', createdAt: new Date(2026, 11, 9, 22, 16, 25).getTime(), isTechnical: true },
  { id: 'a2', action: 'markNotifAsRead', detail: 'notif-1796824997155-770', actor: 'Trần Khôi', createdAt: new Date(2026, 11, 9, 21, 3, 52).getTime(), isTechnical: true },
  { id: 'a2b', action: 'updateProfile', detail: 'Thao tác hệ thống', actor: 'Trần Khôi', createdAt: new Date(2026, 11, 9, 21, 4, 0).getTime() },
  { id: 'a2c', action: 'topupWallet', detail: 'đã nạp tiền vào ví', amount: 50000000, actor: 'Trần Khôi', createdAt: new Date(2026, 11, 9, 21, 5, 0).getTime() },
  { id: 'a2d', action: 'depositEscrow', detail: 'đã ký quỹ', targetId: 'r-porsche', targetTitle: 'Porsche 911 GT3 RS Weissach Package 2024', targetPin: '911300', actor: 'Trần Khôi', createdAt: new Date(2026, 11, 9, 21, 5, 10).getTime() },
  { id: 'a3', action: 'deleteCategory', detail: 'đa', targetTitle: 'đa', actor: 'Phạm Ngọc Thắng', createdAt: new Date(2026, 11, 9, 21, 7, 18).getTime() },
  { id: 'a4', action: 'addCategory', detail: 'đã thêm danh mục "Rượu vang quý hiếm"', targetTitle: 'Rượu vang quý hiếm', actor: 'Phạm Ngọc Thắng', createdAt: new Date(2026, 11, 9, 21, 7, 10).getTime() },
  { id: 'a5', action: 'createRoom', detail: 'đã tạo phiên "Porsche 911 GT3 RS Weissach Package 2024"', targetId: 'r-porsche', targetTitle: 'Porsche 911 GT3 RS Weissach Package 2024', targetPin: '911300', actor: 'Trần Khôi', createdAt: new Date(2026, 11, 9, 21, 3, 17).getTime() },
  { id: 'a5b', action: 'USER_REGISTER', detail: 'đã đăng ký tài khoản "Trần Khôi"', targetId: 'usr-khoi', targetTitle: 'Trần Khôi', targetPaddleId: '#PD-2160', actor: 'Trần Khôi', createdAt: new Date(2026, 11, 9, 21, 2, 0).getTime() },
  { id: 'a6', action: 'ROOM_DELETED', detail: 'Đã xóa vĩnh viễn phiên "Ferrari F8"', targetId: 'r-ferrari', targetTitle: 'Ferrari F8', targetPin: '488900', actor: 'Phạm Ngọc Thắng (#PD-6651)', createdAt: new Date(2026, 11, 1, 22, 37, 41).getTime() },
  { id: 'a7', action: 'deleteRoom', detail: 'đã xóa phiên "Ferrari F8"', targetId: 'r-ferrari', targetTitle: 'Ferrari F8', targetPin: '488900', actor: 'Phạm Ngọc Thắng', createdAt: new Date(2026, 11, 1, 22, 37, 41).getTime() }
];

const importantAudit = formatAuditTableEntries(mixedAuditLogs, { rooms: sampleRooms, users: sampleUsers, includeTechnical: false });
// Technical & noisy/redundant logs (notif, updateProfile, topupWallet, depositEscrow) excluded AND ROOM_DELETED+deleteRoom deduped into 1 row
assert.equal(importantAudit.length, 5);
assert.equal(importantAudit[0].fullTime, '21:07:18 09/12/2026');
assert.equal(importantAudit[0].actionLabel, 'Xóa danh mục');
assert.equal(importantAudit[0].actionGroup, 'GOVERNANCE');
assert.equal(importantAudit[0].tone, 'danger');
assert.equal(importantAudit[0].detailText, 'Danh mục "đa"');
assert.equal(importantAudit[0].actorName, 'Phạm Ngọc Thắng');
assert.equal(importantAudit[0].isActorAdmin, true);

assert.equal(importantAudit[1].actionLabel, 'Thêm danh mục');
assert.equal(importantAudit[1].actionGroup, 'GOVERNANCE');
assert.equal(importantAudit[1].detailText, 'Danh mục "Rượu vang quý hiếm"');

assert.equal(importantAudit[2].actionLabel, 'Tạo phiên đấu giá');
assert.equal(importantAudit[2].actionGroup, 'LIFECYCLE');
assert.equal(importantAudit[2].tone, 'info');
assert.equal(importantAudit[2].detailText, 'Phiên "Porsche 911 GT3 RS Weissach Package 2024" (#911300)');
assert.equal(importantAudit[2].actorName, 'Trần Khôi');
assert.equal(importantAudit[2].isActorAdmin, false);

assert.equal(importantAudit[3].actionLabel, 'Đăng ký tài khoản');
assert.equal(importantAudit[3].actionGroup, 'SECURITY');
assert.equal(importantAudit[3].objectType, 'Tài khoản');
assert.equal(importantAudit[3].objectName, 'Trần Khôi');
assert.equal(importantAudit[3].objectId, '#PD-2160');

assert.equal(importantAudit[4].actionLabel, 'Xóa phiên đấu giá');
assert.equal(importantAudit[4].actionGroup, 'GOVERNANCE');
assert.equal(importantAudit[4].detailText, 'Phiên "Ferrari F8" (#488900)');
assert.equal(importantAudit[4].detailText.includes('Phạm Ngọc Thắng'), false);

const allAudit = formatAuditTableEntries(mixedAuditLogs, { rooms: sampleRooms, users: sampleUsers, includeTechnical: true });
assert.equal(allAudit.length, 10);
assert.equal(allAudit[0].actionLabel, 'Đánh dấu đã đọc');
assert.equal(allAudit[0].tone, 'neutral');
assert.equal(allAudit[0].detailText, 'Đã đọc toàn bộ thông báo hệ thống');
assert.equal(allAudit[0].fullTime, '22:16:25 09/12/2026');
const singleNotifEntry = allAudit.find((e) => e.id === 'a2');
assert.ok(singleNotifEntry);
assert.equal(singleNotifEntry.actionLabel, 'Đánh dấu đã đọc');
assert.ok(singleNotifEntry.detailText.startsWith('Thông báo hệ thống'));
assert.equal(allAudit.some((e) => /markNotifsAsRead|deleteCategory|addCategory/.test(e.actionLabel)), false);

// 8. Legacy Vietnamese DD/MM/YYYY timestamp strings must NOT be parsed as US MM/DD/YYYY
assert.equal(formatAuditTimestamp(null, '21:07:18 9/12/2026'), '21:07:18 09/12/2026');
assert.equal(formatAuditTimestamp(null, '22:37:41 1/12/2026'), '22:37:41 01/12/2026');

// 9. Separated Action & Object fields, Scope tabs, Search, Filters & Pagination
assert.equal(importantAudit[0].timeText, '21:07:18');
assert.equal(importantAudit[0].dateText, '09/12/2026');
assert.equal(importantAudit[0].objectType, 'Danh mục');
assert.equal(importantAudit[0].objectName, 'đa');
assert.equal(importantAudit[0].scope, 'ADMIN');
assert.equal(importantAudit[2].objectType, 'Phiên đấu giá');
assert.equal(importantAudit[2].objectName, 'Porsche 911 GT3 RS Weissach Package 2024');
assert.equal(importantAudit[2].objectId, '#911300');
assert.equal(importantAudit[2].scope, 'USER');
assert.equal(importantAudit[2].actorRole, 'USER');

// Scope filtering (ADMIN vs USER)
const adminOnlyRes = queryAuditLogEntries(importantAudit, { scope: 'ADMIN', page: 1, pageSize: 10 });
assert.equal(adminOnlyRes.total, 3);
assert.ok(adminOnlyRes.items.every((e) => e.scope === 'ADMIN'));
const userOnlyRes = queryAuditLogEntries(importantAudit, { scope: 'USER', page: 1, pageSize: 10 });
assert.equal(userOnlyRes.total, 2);
assert.ok(userOnlyRes.items.every((e) => e.scope === 'USER'));

// Search (diacritic-insensitive Vietnamese)
const searchRes = queryAuditLogEntries(importantAudit, { search: 'ruou vang', page: 1, pageSize: 10 });
assert.equal(searchRes.total, 1);
assert.equal(searchRes.items[0].objectName, 'Rượu vang quý hiếm');

// Action group & Actor filters (LIFECYCLE / GOVERNANCE / SECURITY)
const lifecycleRes = queryAuditLogEntries(importantAudit, { actionGroup: 'LIFECYCLE', actor: 'Trần Khôi', page: 1, pageSize: 10 });
assert.equal(lifecycleRes.total, 1);
assert.equal(lifecycleRes.items[0].actionLabel, 'Tạo phiên đấu giá');

const securityRes = queryAuditLogEntries(importantAudit, { actionGroup: 'SECURITY', page: 1, pageSize: 10 });
assert.equal(securityRes.total, 1);
assert.equal(securityRes.items[0].actionLabel, 'Đăng ký tài khoản');

// Custom date range in UTC+7
const customRangeRes = queryAuditLogEntries(importantAudit, {
  dateRange: 'CUSTOM',
  dateFrom: '2026-12-09',
  dateTo: '2026-12-09',
  page: 1,
  pageSize: 10
});
assert.equal(customRangeRes.total, 4); // excludes 01/12/2026 entry

// Pagination clamping & slicing
const manyEntries = Array.from({ length: 23 }, (_, idx) => ({
  ...allAudit[0],
  id: 'p-' + idx,
  timestampMs: Date.UTC(2026, 11, 9, 12, 0, 0) - idx * 10_000
}));
const page1 = queryAuditLogEntries(manyEntries, { page: 1, pageSize: 10 });
assert.equal(page1.total, 23);
assert.equal(page1.totalPages, 3);
assert.equal(page1.startIndex, 1);
assert.equal(page1.endIndex, 10);
assert.equal(page1.items.length, 10);
const page3 = queryAuditLogEntries(manyEntries, { page: 99, pageSize: 10 });
assert.equal(page3.page, 3);
assert.equal(page3.startIndex, 21);
assert.equal(page3.endIndex, 23);
assert.equal(page3.items.length, 3);

// 10. Legacy settlement reconciliation: Transaction summary & Dashboard stay in sync without double-counting
const legacyOnlyTxs = [
  { id: 'tx-leg-1', uid: 'u1', type: 'SETTLEMENT', status: 'COMPLETED', amount: 16_700_000_000, title: 'Tất toán 100% phiên thắng đấu giá #911300', timestamp: now - 86_400_000 },
  { id: 'tx-leg-2', uid: 'u2', type: 'SETTLEMENT', status: 'COMPLETED', amount: 2_450_000_000, title: 'Tất toán 100% phiên thắng đấu giá #839201', timestamp: now - 2 * 86_400_000 },
  { id: 'tx-top-1', uid: 'u1', type: 'TOPUP', status: 'SUCCESS', amount: 5_000_000_000, timestamp: now - 3 * 86_400_000 }
];
const legacyLedgerSummary = computeTransactionLedgerSummary({ txs: legacyOnlyTxs, deposits: [] });
assert.equal(legacyLedgerSummary.totalLockedEscrow, 0);
assert.equal(legacyLedgerSummary.totalDisbursedPayout, 19_150_000_000, 'Legacy SETTLEMENT without SETTLEMENT_PAYOUT must be reflected in summary payout');
assert.equal(legacyLedgerSummary.settledCount, 2);

// Paired modern SETTLEMENT + SETTLEMENT_PAYOUT must be counted once
const pairedModernTxs = [
  ...legacyOnlyTxs,
  { id: 'tx-mod-s', uid: 'u1', type: 'SETTLEMENT', status: 'COMPLETED', amount: 5_000_000_000, roomId: 'room-mod', roomPin: '555111', timestamp: now - 5_000 },
  { id: 'tx-mod-p', uid: 'u-seller', type: 'SETTLEMENT_PAYOUT', status: 'COMPLETED', amount: 5_000_000_000, roomId: 'room-mod', roomPin: '555111', timestamp: now - 4_500 }
];
const modernLedgerSummary = computeTransactionLedgerSummary({
  txs: pairedModernTxs,
  deposits: [{ id: 'd1', status: 'LOCKED', amount: 300_000_000 }]
});
assert.equal(modernLedgerSummary.totalLockedEscrow, 300_000_000);
assert.equal(modernLedgerSummary.totalDisbursedPayout, 24_150_000_000, 'Paired SETTLEMENT + SETTLEMENT_PAYOUT must not double-count');
assert.equal(modernLedgerSummary.settledCount, 3);

// Dashboard analytics reconciles legacy SETTLEMENT txs even when rooms were reset to WAITING
const waitingResetRooms = [
  { roomId: 'room-101', roomPin: '839201', category: 'watches', categoryName: 'Đồng hồ cao cấp & cổ điển', status: 'WAITING', startPrice: 2_400_000_000 },
  { roomId: 'room-102', roomPin: '911300', category: 'hypercars', categoryName: 'Siêu xe & xe cổ điển', status: 'WAITING', startPrice: 14_500_000_000 }
];
const reconciledDashStats = computeAdminAnalytics({
  rooms: waitingResetRooms,
  users: sampleUsers,
  cats: store.getCategories(),
  deposits: [],
  txs: legacyOnlyTxs,
  now,
  getLotStatus
});
assert.equal(reconciledDashStats.totalGmv, 19_150_000_000);
assert.equal(reconciledDashStats.soldCount, 2);
assert.ok(reconciledDashStats.categoriesBreakdown.some((c) => c.slug === 'hypercars' && c.gmv === 16_700_000_000));
assert.ok(reconciledDashStats.categoriesBreakdown.some((c) => c.slug === 'watches' && c.gmv === 2_450_000_000));
const reconciledChartHtml = buildTrendChartsMarkup(reconciledDashStats);
assert.ok(reconciledChartHtml.includes('<svg'), 'Dashboard charts must render when settled ledger transactions exist');

// Dashboard analytics must NOT double-count when the SOLD room IS present alongside its SETTLEMENT + SETTLEMENT_PAYOUT txs
const activeSoldRoom = {
  roomId: 'room-mod',
  roomPin: '555111',
  category: 'art',
  categoryName: 'Tranh nghệ thuật',
  status: 'ENDED',
  settleOutcome: 'SOLD',
  winnerUid: 'u1',
  finalPrice: 5_000_000_000,
  settledAt: new Date(now - 5_000).toISOString()
};
const dedupedDashStats = computeAdminAnalytics({
  rooms: [activeSoldRoom],
  users: sampleUsers,
  cats: store.getCategories(),
  deposits: [],
  txs: pairedModernTxs.slice(3),
  now,
  getLotStatus
});
assert.equal(dedupedDashStats.totalGmv, 5_000_000_000);
assert.equal(dedupedDashStats.soldCount, 1);

console.log('ADMIN_ANALYTICS_TESTS_PASSED');
