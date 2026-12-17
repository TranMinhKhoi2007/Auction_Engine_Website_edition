import assert from 'node:assert/strict';

const data = new Map();
let failWrite;
globalThis.localStorage = {
  getItem: key => data.get(key) ?? null,
  setItem(key, value) {
    if (key === failWrite) throw new Error('Storage is full');
    data.set(key, String(value));
  },
  removeItem: key => data.delete(key)
};
globalThis.window = { addEventListener() {} };

const { AureliaApp: store } = await import('../src/js/core/state.js');
const { USERS, TRANSACTIONS, ROOMS, DEPOSITS } = store.STORAGE_KEYS;
const admin = store.getUser('usr-thang-6651');
assert.equal(store.getCurrentUser(), null);
assert.equal(store.login(admin.email, 'admin').success, true);

const avatar = 'data:image/webp;base64,cHJvZmlsZQ==';
assert.equal(store.updateProfile({ avatar, address: 'Hồ Chí Minh' }).success, true);
assert.equal(store.topupWallet(1_000_000).success, true);
const adminLedgerKey = TRANSACTIONS + '_' + admin.uid;
const adminLedger = localStorage.getItem(adminLedgerKey);
const expectedAdminBalance = admin.walletAvailable + 1_000_000;
assert.equal(store.withdrawWallet, undefined);

localStorage.setItem('AE_SEED_VERSION_V10', 'old-version');
const previousRooms = localStorage.getItem(ROOMS);
const previousDeposits = localStorage.getItem(DEPOSITS);
const { AureliaApp: reloaded } = await import('../src/js/core/state.js?reload');
assert.equal(reloaded.getCurrentUser().avatar, avatar);
assert.equal(reloaded.getCurrentUser().address, 'Hồ Chí Minh');
assert.equal(reloaded.getCurrentUser().walletAvailable, expectedAdminBalance);
assert.equal(localStorage.getItem(ROOMS), previousRooms);
assert.equal(localStorage.getItem(DEPOSITS), previousDeposits);
assert.equal(reloaded.getTransactions()[0].type, 'TOPUP');

reloaded.logout();
assert.equal(reloaded.getCurrentUser(), null);
assert.equal(reloaded.login(admin.email, 'admin').success, true);
assert.equal(reloaded.getCurrentUser().walletAvailable, expectedAdminBalance);

failWrite = adminLedgerKey;
assert.equal(reloaded.topupWallet(500_000).success, false);
assert.equal(reloaded.getCurrentUser().walletAvailable, expectedAdminBalance);
assert.equal(reloaded.getTransactions()[0].type, 'TOPUP');
failWrite = USERS;
assert.equal(reloaded.updateProfile({ avatar: 'new-avatar' }).success, false);
assert.equal(reloaded.getCurrentUser().avatar, avatar);
failWrite = undefined;

const registration = reloaded.register('Nguyễn Văn Thắng', 'bidder@example.test', 'test-password', 2_000_000);
assert.equal(registration.success, true);
assert.notEqual(reloaded.getCurrentUser().role, 'admin');
assert.equal(reloaded.getCurrentUser().fullName, 'Nguyễn Văn Thắng');
assert.equal(reloaded.updateProfile({ email: admin.email }).success, false);
assert.equal(reloaded.topupWallet(10.5).success, false);
assert.equal(reloaded.topupWallet(500_000).success, true);
assert.equal(reloaded.getCurrentUser().walletAvailable, 2_500_000);
assert.equal(reloaded.getTransactions()[0].uid, registration.user.uid);
assert.equal(JSON.parse(adminLedger)[0].amount, 1_000_000);
assert.equal(reloaded.getTransactions(admin.uid).filter(tx => tx.type === 'TOPUP')[0].amount, 1_000_000);
assert.equal(reloaded.updateProfile({ fullName: 'Nguyễn Văn Thắng A', email: 'member@example.test' }).success, true);
reloaded.logout();
assert.equal(reloaded.login('member@example.test', 'test-password').success, true);
assert.equal(reloaded.getCurrentUser().fullName, 'Nguyễn Văn Thắng A');
assert.equal(reloaded.getCurrentUser().walletAvailable, 2_500_000);

reloaded.logout();
assert.equal(reloaded.login(admin.email, 'admin').success, true);
const { room } = reloaded.createRoom({ title: 'Phiên kiểm thử', startPrice: 1_000_000, stepPrice: 100_000 });
reloaded.logout();
assert.equal(reloaded.login('member@example.test', 'test-password').success, true);
assert.equal(reloaded.depositEscrow(room.roomId).success, true);
assert.equal(reloaded.getCurrentUser().walletAvailable, 2_350_000);
assert.equal(reloaded.getCurrentUser().walletEscrow, 150_000);

const { AureliaApp: bidderReload } = await import('../src/js/core/state.js?bidder-reload');
assert.equal(bidderReload.hasUserDeposited(room.roomId), true);
assert.equal(bidderReload.getCurrentUser().walletEscrow, 150_000);
assert.equal(bidderReload.cancelAuction(room.roomId).settleOutcome, 'CANCELLED');
assert.equal(bidderReload.getCurrentUser().walletAvailable, 2_500_000);
assert.equal(bidderReload.getCurrentUser().walletEscrow, 0);
bidderReload.cancelAuction(room.roomId);
assert.equal(bidderReload.getCurrentUser().walletAvailable, 2_500_000);

// Won item Vault valuation reflects actual winning bid price (not hardcoded 8.5B) & resell creates WAITING room
bidderReload.logout();
assert.equal(bidderReload.login(admin.email, 'admin').success, true);
const { room: winRoom } = bidderReload.createRoom({ title: 'Vault Price Lot', startPrice: 1_000_000, stepPrice: 100_000 });
bidderReload.logout();
assert.equal(bidderReload.login('member@example.test', 'test-password').success, true);
assert.equal(bidderReload.depositEscrow(winRoom.roomId).success, true);
bidderReload.logout();
assert.equal(bidderReload.login(admin.email, 'admin').success, true);
assert.equal(bidderReload.startAuction(winRoom.roomId).status, 'LIVE');
bidderReload.logout();
assert.equal(bidderReload.login('member@example.test', 'test-password').success, true);
assert.equal(bidderReload.placeBid(winRoom.roomId, 1_250_000).success, true);
bidderReload.logout();
assert.equal(bidderReload.login(admin.email, 'admin').success, true);
assert.equal(bidderReload.settleAuction(winRoom.roomId).finalPrice, 1_250_000);
bidderReload.logout();
assert.equal(bidderReload.login('member@example.test', 'test-password').success, true);
const vaultItem = bidderReload.getUserInventory().find(item => item.roomPin === winRoom.roomPin || item.lotId === winRoom.roomId || item.lotId === winRoom.id);
assert.ok(vaultItem);
assert.equal(vaultItem.acquiredPrice, 1_250_000);
assert.equal(vaultItem.estimatedValue, 1_250_000);
assert.notEqual(vaultItem.estimatedValue, 8_500_000_000);

const resellOut = bidderReload.resellLot(winRoom.roomId);
assert.equal(resellOut.success, true);
assert.equal(resellOut.newRoom.status, 'WAITING');
assert.equal(resellOut.newRoom.startTime, null);
assert.equal(resellOut.newRoom.endTime, null);
assert.equal(resellOut.newRoom.sellerId, bidderReload.getCurrentUser().uid);

// Phương án A: Vault item stays visible with activeResell metadata & duplicate resell is blocked
const lockedVaultItem = bidderReload.getUserInventory().find(item => item.roomId === winRoom.roomId);
assert.ok(lockedVaultItem);
assert.equal(lockedVaultItem.activeResellRoomId, resellOut.newRoom.roomId);
assert.equal(lockedVaultItem.activeResellStatus, 'WAITING');
assert.equal(bidderReload.resellLot(winRoom.roomId).success, false);

// Cancelling the active resell unlocks Vault item for a new custom-configured resell
bidderReload.cancelAuction(resellOut.newRoom.roomId, 'Điều chỉnh giá bán lại');
const unlockedVaultItem = bidderReload.getUserInventory().find(item => item.roomId === winRoom.roomId);
assert.equal(unlockedVaultItem.activeResellRoomId, '');
const customResellOut = bidderReload.resellLot(winRoom.roomId, {
  startPrice: 1_500_000,
  stepPrice: 150_000,
  durationSeconds: 1800
});
assert.equal(customResellOut.success, true);
assert.equal(customResellOut.newRoom.startPrice, 1_500_000);
assert.equal(customResellOut.newRoom.stepPrice, 150_000);
assert.equal(customResellOut.newRoom.durationSeconds, 1800);

console.log('ACCOUNT_PERSISTENCE_TESTS_PASSED');
