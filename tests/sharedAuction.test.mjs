import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { auctionApi } from '../server/auction-api.js';
import { sortRoomsDefault, sortRoomsEndingSoonest } from '../src/js/core/room-sort.js';

const dir = mkdtempSync(join(tmpdir(),'auction-test-'));
let api = auctionApi(dir);
function client() {
  let cookie='';
  return async (action,...args) => {
    const req={url:'/api/auction',method:action?'POST':'GET',headers:{cookie,'content-type':'application/json',host:'localhost'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({action,args}));}};
    let reply;
    const res={statusCode:200,setHeader(key,value){if(key==='Set-Cookie')cookie=value.split(';')[0];},end(body){reply=JSON.parse(body);}};
    await api(req,res,()=>{});
    if(reply && typeof reply==='object') Object.defineProperty(reply,'_status',{value:res.statusCode,enumerable:false});
    return reply;
  };
}
const host=client(), member=client(), other=client(), guest=client();
assert.equal((await host('login','admin',process.env.AUCTION_ADMIN_PASSWORD || 'admin')).result?.success,true);
const original = JSON.parse((await host()).values.ae_active_session_user);
const restored = {uid:original.uid,paddleId:original.paddleId,avatar:'data:image/webp;base64,UklGRg==',walletAvailable:26000000000,walletEscrow:0};
assert.ok((await guest('recoverLegacyProfile',restored)).message);
assert.equal((await host('recoverLegacyProfile',restored)).result?.success,true);
assert.ok((await host('recoverLegacyProfile',restored)).message);
const secondAdmin=client();
await secondAdmin('login','admin',process.env.AUCTION_ADMIN_PASSWORD || 'admin');
await Promise.all([host('updateProfile',{avatar:'assets/images/user_avatar.webp'}),secondAdmin('topupWallet',150000)]);
api=auctionApi(dir);
for (const session of [host,secondAdmin]) {
  const state=(await session()).values;
  const saved=JSON.parse(state.ae_active_session_user);
  assert.equal(saved.avatar,'assets/images/user_avatar.webp');
  assert.equal(saved.walletAvailable,26000150000);
  assert.equal(JSON.parse(state['AE_TRANSACTIONS_V10_FINAL_'+saved.uid]).length,2);
}
const person=(await member('register','Nguyễn An','an@example.test','member123',10000000)).result.user;
await other('register','Trần Anh','anh@example.test','member123',10000000);
const initialAuditLogs = JSON.parse((await host()).values.AE_AUDIT_LOGS_V10_FINAL || '[]');
assert.ok(initialAuditLogs.some(l => l.action === 'USER_REGISTER' && l.targetId === person.uid), 'New user registration must be audited');
assert.ok(initialAuditLogs.some(l => l.action === 'ADMIN_LOGIN'), 'Admin login must be audited');
const {room}= (await host('createRoom',{title:'Test',startPrice:1000000,stepPrice:100000})).result;
const rows=(state,key)=>JSON.parse(state.values[key+'_V10_FINAL']);
assert.equal(rows(await host(),'AE_USERS').length,3);
assert.equal(rows(await guest(),'AE_DEPOSITS').length,0);
const watchAdd = (await member('toggleWatchlist', room.roomId)).result;
assert.equal(watchAdd?.added, true);
assert.deepEqual(JSON.parse((await member()).values['AE_WATCHLIST_V10_FINAL_' + person.uid]), [room.roomPin]);
const watchRemove = (await member('toggleWatchlist', room.roomId)).result;
assert.equal(watchRemove?.added, false);
assert.deepEqual(JSON.parse((await member()).values['AE_WATCHLIST_V10_FINAL_' + person.uid]), []);
assert.ok((await member('startAuction',room.roomId)).message);
await member('depositEscrow',room.roomId);
await other('depositEscrow',room.roomId);
await host('startAuction',room.roomId);
const bids=await Promise.all([member('placeBid',room.roomId,1100000),other('placeBid',room.roomId,1100000)]);
assert.equal(bids.filter(b=>b.result?.success).length,1);
await other('placeBid',room.roomId,1200000);
await member('placeBid',room.roomId,1300000);
const settled=(await host('settleAuction',room.roomId)).result;
assert.equal(settled.winnerUid,person.uid);
assert.equal(settled.finalPrice,1300000);
const again=(await host('settleAuction',room.roomId)).result;
assert.equal(again.settledAt,settled.settledAt);
for(const actor of [host,member,other]){
  const seen=rows(await actor(),'AE_ROOMS').find(r=>r.roomId===room.roomId);
  assert.equal(seen.winnerUid,person.uid);
  assert.equal(seen.settledAt,settled.settledAt);
}
assert.equal((await member('placeBid',room.roomId,1500000)).result,undefined);
api=auctionApi(dir);
const logged=(await member('login','an@example.test','member123')).result.user;
assert.equal(logged.walletAvailable,8700000);
assert.equal(logged.walletEscrow,0);
assert.equal((await other('login','anh@example.test','member123')).result.user.walletAvailable,10000000);
// Seller (host) must receive exact final hammer price (1,300,000) once (idempotent despite double settleAuction call)
const hostAfterSale = (await host('login','thang.pn@aurelia.ch','admin')).result.user;
assert.equal(hostAfterSale.walletAvailable, 26000150000 + 1300000);
const hostTxs = JSON.parse((await host()).values['AE_TRANSACTIONS_V10_FINAL_' + hostAfterSale.uid] || '[]');
assert.ok(hostTxs.some(t => t.type === 'SETTLEMENT_PAYOUT' && t.amount === 1300000 && t.uid === hostAfterSale.uid));

// Verify structured Fintech accounting metadata on ESCROW_LOCK, SETTLEMENT, REFUND before demo reset
const memberTxsBeforeReset = JSON.parse((await member()).values['AE_TRANSACTIONS_V10_FINAL_' + person.uid] || '[]');
const memberEscrowTx = memberTxsBeforeReset.find(t => t.type === 'ESCROW_LOCK' && t.roomId === room.roomId);
assert.ok(memberEscrowTx, 'Winner should have ESCROW_LOCK transaction recorded');
assert.equal(memberEscrowTx.amount, 150000);
assert.equal(memberEscrowTx.walletDelta, -150000);
assert.equal(memberEscrowTx.status, 'APPLIED_TO_WIN');

const memberSettleTx = memberTxsBeforeReset.find(t => t.type === 'SETTLEMENT' && t.roomId === room.roomId);
assert.ok(memberSettleTx, 'Winner should have SETTLEMENT transaction with accounting breakdown');
assert.equal(memberSettleTx.hammerPrice, 1300000);
assert.equal(memberSettleTx.depositDeducted, 150000);
assert.equal(memberSettleTx.walletDelta, -1150000);

const otherUidBeforeReset = JSON.parse((await other()).values.ae_active_session_user).uid;
const otherTxsBeforeReset = JSON.parse((await other()).values['AE_TRANSACTIONS_V10_FINAL_' + otherUidBeforeReset] || '[]');
const otherRefundTx = otherTxsBeforeReset.find(t => t.type === 'REFUND' && t.roomId === room.roomId);
assert.ok(otherRefundTx, 'Outbid bidder should have REFUND transaction with positive walletDelta');
assert.equal(otherRefundTx.amount, 150000);
assert.equal(otherRefundTx.walletDelta, 150000);

const { room: customRoom } = (await member('createRoom', { title: 'Custom Reset Test', startPrice: '00001000000', stepPrice: '000100000' })).result;
assert.equal(customRoom.status, 'PENDING_APPROVAL');
assert.ok((await member('startAuction', customRoom.roomId)).message);
assert.ok((await other('depositEscrow', customRoom.roomId)).message);
const approvedCustom = (await host('approveRoom', customRoom.roomId)).result;
assert.equal(approvedCustom?.success, true);
assert.equal(approvedCustom?.room?.status, 'WAITING');
assert.ok((await host('rejectRoom', customRoom.roomId, 'Đã duyệt rồi')).message);
await host('startAuction', 'room-101');
await other('depositEscrow', customRoom.roomId);
await host('startAuction', customRoom.roomId);
const overBidReply = await other('placeBid', customRoom.roomId, 99999900000);
assert.equal(overBidReply.isOverLimit, true);
assert.equal(typeof overBidReply.maxAffordable, 'number');
assert.ok(overBidReply.message.startsWith('Mức tối đa bạn có thể trả hiện tại là'));
assert.equal((await other()).values.ae_active_session_user ? JSON.parse((await other()).values.ae_active_session_user).walletEscrow : 0, 150000);
await member('toggleWatchlist', 'room-101');
const selfWatchReply = await member('toggleWatchlist', customRoom.roomId);
assert.equal(selfWatchReply._status, 403);
assert.ok(selfWatchReply.message.includes('chính mình tạo'));
const otherWatchCustom = await other('toggleWatchlist', customRoom.roomId);
assert.equal(otherWatchCustom.result?.added, true);
const hostSelfWatch = await host('toggleWatchlist', 'room-101');
assert.equal(hostSelfWatch._status, 403);
assert.ok(hostSelfWatch.message.includes('chính mình tạo'));

// Notifications verification across actors & roles BEFORE demo reset clears notifications
const notifsOf = (res) => JSON.parse(res.values.AE_NOTIFICATIONS_V10_FINAL || '[]');
const hostNotifs = notifsOf(await host());
assert.ok(hostNotifs.some(n => n.category === 'finance' && n.color === 'green' && n.message.includes('Nạp tiền thành công')));
assert.ok(hostNotifs.some(n => n.category === 'seller' && n.color === 'gold' && n.title.includes('lượt trả giá đầu tiên')));
assert.ok(hostNotifs.some(n => n.category === 'seller' && n.color === 'green' && n.title.includes('chốt thành công')));

const memberNotifs = notifsOf(await member());
assert.ok(memberNotifs.some(n => n.category === 'system' && n.color === 'gold' && n.message.includes(person.paddleId)));
assert.ok(memberNotifs.some(n => n.category === 'finance' && n.color === 'gold' && n.title.includes('Khóa tiền ký quỹ')));
assert.ok(memberNotifs.some(n => n.category === 'auction' && n.color === 'green' && n.link === 'dashboard.html?tab=won-lots'));
assert.ok(memberNotifs.some(n => n.category === 'finance' && n.color === 'green' && n.link === 'dashboard.html?tab=vault'));
// Placing a bid must NOT create a "đặt bid" notification in the bidder's own bell
assert.equal(memberNotifs.some(n => n.title.includes('Đặt giá thành công') || n.title.includes('Trả giá thành công')), false);

const otherNotifs = notifsOf(await other());
assert.ok(otherNotifs.some(n => n.category === 'auction' && n.color === 'red' && n.link === 'live-room.html?room=' + room.roomPin));
assert.ok(otherNotifs.some(n => n.category === 'auction' && n.color === 'gold' && n.message.includes('hoàn về ví')));
assert.ok(otherNotifs.some(n => n.category === 'finance' && n.color === 'green' && n.link === 'dashboard.html?tab=escrow-history'));

const memberResetReply = await member('resetDemoData');
assert.equal(memberResetReply._status, 403);
assert.ok(memberResetReply.message);
assert.equal((await host('resetDemoData')).result?.success, true);

api=auctionApi(dir);
const afterRooms = rows(await host(), 'AE_ROOMS');
assert.equal(afterRooms.some(r => r.roomId === room.roomId || r.roomId === customRoom.roomId), false);
const baseRoom101 = afterRooms.find(r => r.roomId === 'room-101');
assert.equal(baseRoom101.status, 'WAITING');
assert.equal(baseRoom101.currentPrice, baseRoom101.startPrice);
assert.equal(baseRoom101.leaderUid, '');
assert.equal(baseRoom101.winnerUid, '');
assert.equal(baseRoom101.participantsCount, 0);
assert.equal(rows(await host(), 'AE_BIDS').length, 0);
assert.equal(rows(await host(), 'AE_DEPOSITS').length, 0);
assert.equal(rows(await host(), 'AE_USERS').length, 3);
const hostAfter = JSON.parse((await host()).values.ae_active_session_user);
assert.equal(hostAfter.avatar, 'assets/images/user_avatar.webp');
assert.equal(hostAfter.walletAvailable, 26001450000);
assert.deepEqual(JSON.parse((await host()).values['AE_TRANSACTIONS_V10_FINAL_' + hostAfter.uid] || '[]'), [], 'Reset demo (Cách A) must clear all host transactions');
assert.deepEqual(JSON.parse((await host()).values.adminTransactions || '[]'), [], 'Reset demo (Cách A) must leave adminTransactions completely clean');
assert.deepEqual(notifsOf(await host()), [], 'Reset demo (Cách A) must clear host notifications');
const memberAfter = JSON.parse((await member()).values.ae_active_session_user);
assert.equal(memberAfter.walletAvailable, 8700000);
assert.deepEqual(JSON.parse((await member()).values['AE_WATCHLIST_V10_FINAL_' + person.uid]), [baseRoom101.roomPin]);
assert.deepEqual(JSON.parse((await member()).values['AE_TRANSACTIONS_V10_FINAL_' + person.uid] || '[]'), [], 'Reset demo (Cách A) must clear all buyer transactions');
assert.deepEqual(JSON.parse((await member()).values['AE_VAULT_V10_FINAL_' + person.uid] || '[]'), [], 'Reset demo (Cách A) must clear won vault items');
assert.deepEqual(notifsOf(await member()), [], 'Reset demo (Cách A) must clear buyer notifications');
const otherAfter = JSON.parse((await other()).values.ae_active_session_user);
assert.equal(otherAfter.walletAvailable, 10000000);
assert.equal(otherAfter.walletEscrow, 0);
assert.deepEqual(JSON.parse((await other()).values['AE_TRANSACTIONS_V10_FINAL_' + otherAfter.uid] || '[]'), [], 'Reset demo (Cách A) must clear all other member transactions');
assert.deepEqual(notifsOf(await other()), [], 'Reset demo (Cách A) must clear other member notifications');

// Watchlist live opening + Admin cancel notification + markNotifsAsRead
await host('startAuction', 'room-101');
const memberWatchOpenNotifs = notifsOf(await member());
assert.ok(memberWatchOpenNotifs.some(n => n.category === 'watchlist' && n.color === 'gold' && n.link === 'live-room.html?room=' + baseRoom101.roomPin));
await other('topupWallet', 400000000);
assert.equal((await other('depositEscrow', 'room-101')).result?.success, true);
await host('cancelAuction', 'room-101', 'Bảo trì hệ thống');
const otherCancelNotifs = notifsOf(await other());
assert.ok(otherCancelNotifs.some(n => n.category === 'system' && n.color === 'red' && n.title.includes('đã bị hủy')));

await member('markNotifsAsRead');
assert.equal(notifsOf(await member()).every(n => n.read === true), true);

// Resell flow: regular user room starts PENDING_APPROVAL -> Admin approves to WAITING -> Live -> Settled -> Resell
const otherBalanceBeforeSell = rows(await other(), 'AE_USERS').find(u => u.email === 'anh@example.test').walletAvailable;
const { room: wonRoom } = (await other('createRoom', { title: 'Resell Target Lot', startPrice: 1000000, stepPrice: 100000 })).result;
assert.equal(wonRoom.status, 'PENDING_APPROVAL');
assert.equal((await host('approveRoom', wonRoom.roomId)).result?.room?.status, 'WAITING');
assert.equal((await member('depositEscrow', wonRoom.roomId)).result?.success, true);
assert.equal((await other('startAuction', wonRoom.roomId)).result?.status, 'LIVE');
assert.equal((await member('placeBid', wonRoom.roomId, '00001200000')).result?.success, true);
const settledWon = (await other('settleAuction', wonRoom.roomId)).result;
assert.equal(settledWon.finalPrice, 1200000);
assert.equal(settledWon.winnerUid, person.uid);
const otherAfterFirstSale = (await other('login', 'anh@example.test', 'member123')).result.user;
assert.equal(otherAfterFirstSale.walletAvailable, otherBalanceBeforeSell + 1200000, 'Regular user seller must be credited exact hammer price');
const otherUid = otherAfterFirstSale.uid;
assert.ok(
  JSON.parse((await member()).values['AE_VAULT_V10_FINAL_' + person.uid] || '[]').some(v => v.roomId === wonRoom.roomId),
  'Winner vault should receive won item before resell'
);

// Invalid custom resell options must be rejected
assert.ok((await member('resellLot', wonRoom.roomId, { startPrice: 50000, stepPrice: 10000, durationSeconds: 600 })).message);
assert.ok((await member('resellLot', wonRoom.roomId, { startPrice: 1500000, stepPrice: 900000, durationSeconds: 600 })).message);
assert.ok((await member('resellLot', wonRoom.roomId, { startPrice: 1500000, stepPrice: 100000, durationSeconds: 30 })).message);

const resellRes = (await member('resellLot', wonRoom.roomId, { startPrice: 1500000, stepPrice: 200000, durationSeconds: 900 })).result;
assert.equal(resellRes?.success, true);
const resoldRoom = resellRes.newRoom;
assert.equal(resoldRoom.status, 'WAITING');
assert.equal(resoldRoom.startPrice, 1500000);
assert.equal(resoldRoom.stepPrice, 200000);
assert.equal(resoldRoom.depositAmount, 225000);
assert.equal(resoldRoom.durationSeconds, 900);
assert.equal(resoldRoom.startTime, null);
assert.equal(resoldRoom.endTime, null);
assert.equal(resoldRoom.sellerId, person.uid);
assert.equal(resoldRoom.resoldFromRoomId, wonRoom.roomId);
assert.equal(resoldRoom.title, '[Tái Niêm Yết] Resell Target Lot');

// Duplicate resell must be blocked while resold room is WAITING
const dupResellWaiting = await member('resellLot', wonRoom.roomId, { startPrice: 1600000, stepPrice: 200000, durationSeconds: 900 });
assert.equal(dupResellWaiting.result, undefined);
assert.ok(dupResellWaiting.message && dupResellWaiting.message.includes('trùng lặp'));

// Non-seller can deposit & bid once new host (member) starts the resold auction, and duplicate resell stays blocked while LIVE
const memberBalanceBeforeResellSale = rows(await member(), 'AE_USERS').find(u => u.uid === person.uid).walletAvailable;
assert.equal((await other('depositEscrow', resoldRoom.roomId)).result?.success, true);
assert.equal((await member('startAuction', resoldRoom.roomId)).result?.status, 'LIVE');
const dupResellLive = await member('resellLot', wonRoom.roomId);
assert.equal(dupResellLive.result, undefined);
assert.ok(dupResellLive.message && dupResellLive.message.includes('trùng lặp'));
assert.equal((await other('placeBid', resoldRoom.roomId, resoldRoom.startPrice + resoldRoom.stepPrice)).result?.success, true);
const resoldSettled = (await member('settleAuction', resoldRoom.roomId)).result;
assert.equal(resoldSettled.status, 'ENDED');
assert.equal(resoldSettled.finalPrice, resoldRoom.startPrice + resoldRoom.stepPrice);
const memberBalanceAfterResellSale = rows(await member(), 'AE_USERS').find(u => u.uid === person.uid).walletAvailable;
assert.equal(memberBalanceAfterResellSale, memberBalanceBeforeResellSale + resoldSettled.finalPrice, 'Reseller must be credited exact hammer price when resold lot sells');

// Ownership transfer: sold item must be removed from reseller's vault & cannot be resold again, and appears in buyer's vault
const sourceRoomAfterResell = rows(await host(), 'AE_ROOMS').find(r => r.roomId === wonRoom.roomId);
assert.equal(sourceRoomAfterResell.resoldSoldRoomId, resoldRoom.roomId);
assert.equal(sourceRoomAfterResell.resoldToUid, otherUid);
const memberVaultAfterSale = JSON.parse((await member()).values['AE_VAULT_V10_FINAL_' + person.uid] || '[]');
assert.equal(memberVaultAfterSale.some(v => v.roomId === wonRoom.roomId), false, 'Sold resold item must be removed from reseller vault');
const buyerVaultAfterSale = JSON.parse((await other()).values['AE_VAULT_V10_FINAL_' + otherUid] || '[]');
assert.equal(buyerVaultAfterSale.some(v => v.roomId === resoldRoom.roomId), true, 'New buyer vault must receive purchased resold item');
assert.ok((await member('resellLot', wonRoom.roomId)).message, 'Reseller must not be able to resell an already-sold item again');

// Admin deletes an un-deposited room -> room count & audit log update immediately on server
const roomsBeforeDelete = rows(await host(), 'AE_ROOMS').length;
const { room: tempRoom } = (await host('createRoom', { title: 'Temp Admin Delete Lot', startPrice: 500000, stepPrice: 50000 })).result;
assert.equal(rows(await host(), 'AE_ROOMS').length, roomsBeforeDelete + 1);
assert.equal((await host('deleteRoom', tempRoom.roomId)).result, true);
assert.equal(rows(await host(), 'AE_ROOMS').length, roomsBeforeDelete);
const auditLogsAfterDelete = rows(await host(), 'AE_AUDIT_LOGS');
assert.equal(
  auditLogsAfterDelete.filter(l => (l.action === 'ROOM_DELETED' || l.action === 'deleteRoom') && l.targetId === tempRoom.roomId).length,
  1,
  'Deleting a room must record exactly 1 audit log (no duplicate)'
);
assert.ok(auditLogsAfterDelete.some(l =>
  l.action === 'ROOM_DELETED' &&
  l.targetId === tempRoom.roomId &&
  l.targetTitle === 'Temp Admin Delete Lot' &&
  l.detail.includes('Temp Admin Delete Lot')
));
assert.equal(
  auditLogsAfterDelete.some(l => ['markNotifsAsRead', 'markNotifAsRead', 'toggleWatchlist', 'updateProfile', 'topupWallet', 'depositEscrow', 'placeBid'].includes(l.action)),
  false,
  'UI noise and ledger/bid duplicates must NOT be recorded in Audit Log'
);
assert.ok(auditLogsAfterDelete.some(l => l.action === 'resetDemoData'), 'Demo reset must be audited');
assert.ok(auditLogsAfterDelete.some(l => l.action === 'cancelAuction' && l.reason === 'Bảo trì hệ thống'), 'Cancel auction reason must be audited');
assert.ok(auditLogsAfterDelete.some(l => l.action === 'USER_LOGIN'), 'Regular member login must be audited');
await member('logout');
const logsAfterLogout = rows(await host(), 'AE_AUDIT_LOGS');
assert.ok(logsAfterLogout.some(l => l.action === 'USER_LOGOUT' && l.actorUid === person.uid), 'Member logout must be audited');
const reloginRes = await member('login', 'an@example.test', 'member123');
assert.equal(reloginRes.result?.success, true);
const logsAfterRelogin = rows(await host(), 'AE_AUDIT_LOGS');
assert.ok(
  logsAfterRelogin.filter(l => l.action === 'USER_LOGIN' && l.actorUid === person.uid).length >= 1,
  'Re-login after logout must be audited'
);

// Verify GET /admin/dashboard/alerts authorization and response shape
async function fetchAlerts(cookieHeader = '') {
  let statusCode = 200;
  let body = '';
  const req = { url: '/admin/dashboard/alerts', method: 'GET', headers: { cookie: cookieHeader, host: 'localhost' } };
  await api(req, { statusCode: 200, setHeader() {}, end(txt) { statusCode = this.statusCode; body = JSON.parse(txt); } }, () => {});
  return { statusCode, body };
}
const unauthAlerts = await fetchAlerts('');
assert.equal(unauthAlerts.statusCode, 403);

let adminCookie = '';
await api(
  {
    url: '/api/auction',
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'localhost' },
    async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ action: 'login', args: ['admin', process.env.AUCTION_ADMIN_PASSWORD || 'admin'] })); }
  },
  {
    statusCode: 200,
    setHeader(k, v) { if (k === 'Set-Cookie') adminCookie = v.split(';')[0]; },
    end() {}
  },
  () => {}
);
const adminAlerts = await fetchAlerts(adminCookie);
assert.equal(adminAlerts.statusCode, 200);
assert.ok(Array.isArray(adminAlerts.body.alerts));
assert.ok(adminAlerts.body.alerts.some(a => a.type === 'waiting_rooms' && a.count > 0 && a.link.includes('adm-auctions')));

// Backend integer coercion when numeric strings with leading zeros are posted directly
const zeroUserClient = client();
const zeroReg = (await zeroUserClient('register', 'Zero Balance', 'zero@example.test', 'member123', '0000')).result;
assert.equal(zeroReg?.success, true);
assert.strictEqual(zeroReg.user.walletAvailable, 0);

const paddedUserClient = client();
const paddedReg = (await paddedUserClient('register', 'Padded Balance', 'padded@example.test', 'member123', '0000000003999000')).result;
assert.equal(paddedReg?.success, true);
assert.strictEqual(paddedReg.user.walletAvailable, 3999000);
assert.ok((await paddedUserClient('topupWallet', '0000')).message);
const paddedTopup = (await paddedUserClient('topupWallet', '0000000001000000')).result;
assert.equal(paddedTopup?.success, true);
assert.strictEqual(paddedTopup.balance, 4999000);

// Account lock guard (cannot lock self/admin) + lock reason persisted to Audit Log without duplicate rows
assert.ok((await host('toggleUserLock', original.uid, 'Self lock test')).message);
const lockReason = 'Vi phạm quy chế đặt giá';
const lockRes = (await host('toggleUserLock', paddedReg.user.uid, lockReason)).result;
assert.equal(lockRes?.success, true);
assert.equal(lockRes?.isLocked, true);
const lockLogs = rows(await host(), 'AE_AUDIT_LOGS').filter(l => l.targetId === paddedReg.user.uid && (l.action === 'TOGGLE_USER_LOCK' || l.action === 'toggleUserLock'));
assert.equal(lockLogs.length, 1);
assert.equal(lockLogs[0].reason, lockReason);

// Default room sorting: LIVE (longest remaining first) -> WAITING -> ENDED
const refNow = Date.now();
const unsortedSample = [
  { roomId: 'ended-old', status: 'ENDED', endTime: new Date(refNow - 3600_000).toISOString() },
  { roomId: 'wait-1', status: 'WAITING', endTime: null },
  { roomId: 'live-10m', status: 'LIVE', endTime: new Date(refNow + 10 * 60_000).toISOString() },
  { roomId: 'live-45m', status: 'LIVE', endTime: new Date(refNow + 45 * 60_000).toISOString() },
  { roomId: 'ended-recent', status: 'ENDED', settledAt: new Date(refNow - 60_000).toISOString() },
  { roomId: 'live-20m', status: 'LIVE', endTime: new Date(refNow + 20 * 60_000).toISOString() },
  { roomId: 'wait-2', status: 'WAITING', endTime: null }
];
const defaultSortedIds = sortRoomsDefault(unsortedSample, { now: refNow }).map(r => r.roomId);
assert.deepEqual(defaultSortedIds, [
  'live-45m',
  'live-20m',
  'live-10m',
  'wait-1',
  'wait-2',
  'ended-recent',
  'ended-old'
]);
const soonestSortedIds = sortRoomsEndingSoonest(unsortedSample, { now: refNow }).map(r => r.roomId);
assert.deepEqual(soonestSortedIds, [
  'live-10m',
  'live-20m',
  'live-45m',
  'wait-1',
  'wait-2',
  'ended-recent',
  'ended-old'
]);

// Seller relist of an unsold (NO_BIDS) auction works, while another user cannot relist it
const unsoldCreated = (await member('createRoom', { title: 'Unsold Relist Test', startPrice: 5000000, stepPrice: 200000 })).result.room;
await host('approveRoom', unsoldCreated.roomId);
await member('startAuction', unsoldCreated.roomId);
const unsoldEnded = (await member('settleAuction', unsoldCreated.roomId)).result;
assert.equal(unsoldEnded.settleOutcome, 'NO_BIDS');
assert.ok((await other('resellLot', unsoldCreated.roomId)).message, 'Non-seller cannot relist another seller unsold lot');
const relistReply = (await member('resellLot', unsoldCreated.roomId, { startPrice: 4500000, stepPrice: 250000, durationSeconds: 1200 })).result;
assert.equal(relistReply?.success, true, 'Seller can relist their own unsold lot with custom pricing/duration');
assert.equal(relistReply.newRoom.startPrice, 4500000, 'Unsold relist applies custom startPrice');
assert.equal(relistReply.newRoom.stepPrice, 250000);
assert.equal(relistReply.newRoom.durationSeconds, 1200);
assert.equal(relistReply.newRoom.status, 'WAITING');
// Duplicate relist while active is blocked, then unlocked once cancelled
assert.ok((await member('resellLot', unsoldCreated.roomId)).message, 'Duplicate relist while WAITING must be blocked');
await member('cancelAuction', relistReply.newRoom.roomId, 'Hủy để chỉnh lại lịch');
const relistAfterCancel = (await member('resellLot', unsoldCreated.roomId, { startPrice: 4000000, stepPrice: 200000, durationSeconds: 600 })).result;
assert.equal(relistAfterCancel?.success, true, 'Seller can relist again once prior relist was cancelled');
assert.equal(relistAfterCancel.newRoom.startPrice, 4000000);

// Legacy watchlist hygiene: self-created rooms, deleted/non-existent rooms, and duplicates are purged automatically
const deletableWatchRoom = (await other('createRoom', { title: 'Deletable Watched Lot', startPrice: 3000000, stepPrice: 100000 })).result.room;
await host('approveRoom', deletableWatchRoom.roomId);
assert.equal((await member('toggleWatchlist', deletableWatchRoom.roomId)).result?.added, true);
{
  const db = new DatabaseSync(join(dir, 'auction.sqlite'));
  const row = db.prepare('SELECT version, data FROM auction_state WHERE id=1').get();
  const parsedState = JSON.parse(row.data);
  const wlKey = 'AE_WATCHLIST_V10_FINAL_' + person.uid;
  const roomsKey = Object.keys(parsedState).find(k => k.startsWith('AE_ROOMS'));
  const roomsArr = JSON.parse(parsedState[roomsKey]);
  const ownTarget = roomsArr.find(r => r.roomId === unsoldCreated.roomId);
  ownTarget.likedBy = [person.uid];
  ownTarget.likesCount = (ownTarget.baseLikes || 20) + 1;
  parsedState[roomsKey] = JSON.stringify(roomsArr);
  // Inject legacy dirty watchlist: own room + deleted ghost room + duplicate valid room + deletable room
  parsedState[wlKey] = JSON.stringify([
    unsoldCreated.roomPin,
    '999888',
    baseRoom101.roomId,
    baseRoom101.roomPin,
    deletableWatchRoom.roomPin
  ]);
  db.prepare('UPDATE auction_state SET version=?, data=? WHERE id=1').run(row.version + 1, JSON.stringify(parsedState));
  db.close();
}
api = auctionApi(dir);
const cleanedMemberWl = JSON.parse((await member()).values['AE_WATCHLIST_V10_FINAL_' + person.uid]);
assert.deepEqual(cleanedMemberWl, [baseRoom101.roomPin, deletableWatchRoom.roomPin], 'Self-owned, deleted, and duplicate watchlist entries must be purged');
const cleanedOwnRoom = rows(await host(), 'AE_ROOMS').find(r => r.roomId === unsoldCreated.roomId);
assert.equal((cleanedOwnRoom.likedBy || []).includes(person.uid), false, 'Self-like on seller own room must be scrubbed');

// Deleting a watched room removes it from watcher watchlist while still sending cancellation notification
assert.equal((await host('deleteRoom', deletableWatchRoom.roomId)).result, true);
const afterDeleteMemberWl = JSON.parse((await member()).values['AE_WATCHLIST_V10_FINAL_' + person.uid]);
assert.deepEqual(afterDeleteMemberWl, [baseRoom101.roomPin], 'Deleted room must be removed from watcher watchlist');
const afterDeleteNotifs = notifsOf(await member());
assert.ok(afterDeleteNotifs.some(n => n.title.includes('đã bị hủy') && n.message.includes('Deletable Watched Lot')), 'Watcher still receives cancellation notification on room delete');

// Newly created room starts at 0 likes and counts real user likes accurately (never defaults to 20)
const freshLikeRoom = (await member('createRoom', { title: 'Fresh Zero Likes Lot', startPrice: 4000000, stepPrice: 200000 })).result.room;
assert.equal(freshLikeRoom.baseLikes, 0);
assert.equal(freshLikeRoom.likesCount, 0);
await host('approveRoom', freshLikeRoom.roomId);
const likeOnRes = (await other('toggleWatchlist', freshLikeRoom.roomId)).result;
assert.equal(likeOnRes?.added, true);
assert.equal(likeOnRes?.likesCount, 1, 'First real user like on new room must make likesCount === 1');
const likeOffRes = (await other('toggleWatchlist', freshLikeRoom.roomId)).result;
assert.equal(likeOffRes?.added, false);
assert.equal(likeOffRes?.likesCount, 0, 'Removing like returns new room likesCount to 0');

// Media table separation: POST /api/media, GET /api/media/:id with immutable cache, auto-extraction on createRoom, max 5 limit, orphan cleanup on deleteRoom
async function postMediaRaw(cookieHeader, contentType, bodyBuf) {
  let statusCode = 200;
  const headers = {};
  let rawBody = null;
  const req = {
    url: '/api/media',
    method: 'POST',
    headers: { cookie: cookieHeader, 'content-type': contentType, host: 'localhost' },
    async *[Symbol.asyncIterator]() { yield bodyBuf; }
  };
  await api(req, {
    statusCode: 200,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    end(b) { statusCode = this.statusCode; rawBody = JSON.parse(String(b)); }
  }, () => {});
  return { statusCode, headers, body: rawBody };
}
async function getMediaRaw(mediaUrl) {
  let statusCode = 200;
  const headers = {};
  let rawBody = null;
  const req = { url: mediaUrl, method: 'GET', headers: { host: 'localhost' } };
  await api(req, {
    statusCode: 200,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    end(b) { statusCode = this.statusCode; rawBody = b; }
  }, () => {});
  return { statusCode, headers, body: rawBody };
}

const sampleWebpBytes = Buffer.from('52494646100000005745425056503820', 'hex');
const sampleDataUrl = 'data:image/webp;base64,' + sampleWebpBytes.toString('base64');

// Unauthenticated upload must fail with 401
const unauthUpload = await postMediaRaw('', 'image/webp', sampleWebpBytes);
assert.equal(unauthUpload.statusCode, 401);

// Authenticated binary upload succeeds and serves binary back with immutable cache header
const binUpload = await postMediaRaw(adminCookie, 'image/webp', sampleWebpBytes);
assert.equal(binUpload.statusCode, 200);
assert.match(binUpload.body.url, /^\/api\/media\/img-[a-f0-9]{24}$/);
const fetchedBin = await getMediaRaw(binUpload.body.url);
assert.equal(fetchedBin.statusCode, 200);
assert.equal(fetchedBin.headers['content-type'], 'image/webp');
assert.ok(String(fetchedBin.headers['cache-control'] || '').includes('immutable'));
assert.deepEqual(Buffer.from(fetchedBin.body), sampleWebpBytes);

// Reject > 5 images on createRoom
const tooManyImgRes = await host('createRoom', {
  title: 'Too Many Photos Lot',
  startPrice: 1000000,
  stepPrice: 100000,
  images: [
    'assets/images/nautilus-5711r.webp',
    'assets/images/patek_nautilus_caseback.webp',
    'assets/images/patek_nautilus_profile.webp',
    'assets/images/gt3rs-weissach.webp',
    'assets/images/f8-tributo.webp',
    'assets/images/leica-m6-titanium.webp'
  ]
});
assert.ok(tooManyImgRes.message && tooManyImgRes.message.includes('5'));

// Multi-image createRoom extracts embedded base64 dataUrl into SQLite media table instead of storing Base64 inside auction_state JSON
const multiMediaRoom = (await host('createRoom', {
  title: 'Multi Gallery SQLite Media Lot',
  startPrice: 2000000,
  stepPrice: 100000,
  images: [binUpload.body.url, sampleDataUrl, 'assets/images/patek_nautilus_caseback.webp']
})).result.room;
assert.equal(multiMediaRoom.images.length, 3);
assert.equal(multiMediaRoom.images[0], binUpload.body.url);
assert.match(multiMediaRoom.images[1], /^\/api\/media\/img-[a-f0-9]{24}$/, 'Embedded dataUrl must be extracted to /api/media/:id');
assert.equal(multiMediaRoom.images[2], 'assets/images/patek_nautilus_caseback.webp');

const fetchedExtracted = await getMediaRaw(multiMediaRoom.images[1]);
assert.equal(fetchedExtracted.statusCode, 200);
assert.deepEqual(Buffer.from(fetchedExtracted.body), sampleWebpBytes);

// Ensure auction_state JSON does NOT store raw base64 for that room
{
  const dbCheck = new DatabaseSync(join(dir, 'auction.sqlite'));
  const rawState = dbCheck.prepare('SELECT data FROM auction_state WHERE id=1').get().data;
  assert.equal(rawState.includes(sampleDataUrl), false, 'auction_state JSON must not contain raw Base64 image data');
  dbCheck.close();
}

// Deleting the room immediately cleans up its orphaned media rows from SQLite
assert.equal((await host('deleteRoom', multiMediaRoom.roomId)).result, true);
assert.equal((await getMediaRaw(multiMediaRoom.images[0])).statusCode, 404, 'Orphaned media must be removed after room deletion');
assert.equal((await getMediaRaw(multiMediaRoom.images[1])).statusCode, 404, 'Extracted media must be removed after room deletion');

// Redeploy/restart hygiene must preserve LIVE status for expired rooms until expire() settles them properly
const redeployLot = (await host('createRoom', { title: 'Redeploy Expiry Lot', startPrice: 2000000, stepPrice: 100000 })).result.room;
assert.equal((await member('depositEscrow', redeployLot.roomId)).result?.success, true);
assert.equal((await host('startAuction', redeployLot.roomId)).result?.status, 'LIVE');
assert.equal((await member('placeBid', redeployLot.roomId, 2100000)).result?.success, true);
{
  const db = new DatabaseSync(join(dir, 'auction.sqlite'));
  const row = db.prepare('SELECT version, data FROM auction_state WHERE id=1').get();
  const parsed = JSON.parse(row.data);
  const roomsKey = Object.keys(parsed).find(k => k.startsWith('AE_ROOMS'));
  const roomsArr = JSON.parse(parsed[roomsKey]);
  const target = roomsArr.find(r => r.roomId === redeployLot.roomId);
  target.endTime = new Date(Date.now() - 5_000).toISOString();
  target.images = [sampleDataUrl]; // trigger roomsDirty during startup hygiene
  parsed[roomsKey] = JSON.stringify(roomsArr);
  db.prepare('UPDATE auction_state SET version=?, data=? WHERE id=1').run(row.version + 1, JSON.stringify(parsed));
  db.close();
}
api = auctionApi(dir);
const redeploySettledRoom = rows(await host(), 'AE_ROOMS').find(r => r.roomId === redeployLot.roomId);
assert.equal(redeploySettledRoom.status, 'ENDED');
assert.equal(redeploySettledRoom.settleOutcome, 'SOLD', 'Expired LIVE room must be settled cleanly on restart instead of stranded without winner');
assert.equal(redeploySettledRoom.winnerUid, person.uid);
assert.equal(redeploySettledRoom.finalPrice, 2100000);
assert.match(redeploySettledRoom.images[0], /^\/api\/media\/img-[a-f0-9]{24}$/);

console.log('SHARED_AUCTION_TEST_PASSED');
