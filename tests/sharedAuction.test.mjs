import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auctionApi } from '../server/auction-api.js';

const dir = mkdtempSync(join(tmpdir(),'auction-test-'));
let api = auctionApi(dir);
function client() {
  let cookie='';
  return async (action,...args) => {
    const req={url:'/api/auction',method:action?'POST':'GET',headers:{cookie,'content-type':'application/json',host:'localhost'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({action,args}));}};
    let reply;
    await api(req,{setHeader(key,value){if(key==='Set-Cookie')cookie=value.split(';')[0];},end(body){reply=JSON.parse(body);}},()=>{});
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

const { room: customRoom } = (await member('createRoom', { title: 'Custom Reset Test', startPrice: 1000000, stepPrice: 100000 })).result;
await host('startAuction', 'room-101');
await other('depositEscrow', customRoom.roomId);
await host('startAuction', customRoom.roomId);
const overBidReply = await other('placeBid', customRoom.roomId, 99999900000);
assert.equal(overBidReply.isOverLimit, true);
assert.equal(typeof overBidReply.maxAffordable, 'number');
assert.ok(overBidReply.message.startsWith('Mức tối đa bạn có thể trả hiện tại là'));
assert.equal((await other()).values.ae_active_session_user ? JSON.parse((await other()).values.ae_active_session_user).walletEscrow : 0, 150000);
await member('toggleWatchlist', 'room-101');
await member('toggleWatchlist', customRoom.roomId);
assert.ok((await member('resetDemoData')).message);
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
assert.equal(hostAfter.walletAvailable, 26000150000);
assert.equal(JSON.parse((await host()).values['AE_TRANSACTIONS_V10_FINAL_' + hostAfter.uid]).length, 2);
const memberAfter = JSON.parse((await member()).values.ae_active_session_user);
assert.equal(memberAfter.walletAvailable, 8700000);
assert.deepEqual(JSON.parse((await member()).values['AE_WATCHLIST_V10_FINAL_' + person.uid]), [baseRoom101.roomPin]);
const otherAfter = JSON.parse((await other()).values.ae_active_session_user);
assert.equal(otherAfter.walletAvailable, 10000000);
assert.equal(otherAfter.walletEscrow, 0);

// Notifications verification across actors & roles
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

// Resell flow: winner creates a WAITING resell room with full host + bidder controls
const { room: wonRoom } = (await other('createRoom', { title: 'Resell Target Lot', startPrice: 1000000, stepPrice: 100000 })).result;
assert.equal((await member('depositEscrow', wonRoom.roomId)).result?.success, true);
assert.equal((await other('startAuction', wonRoom.roomId)).result?.status, 'LIVE');
assert.equal((await member('placeBid', wonRoom.roomId, 1200000)).result?.success, true);
const settledWon = (await other('settleAuction', wonRoom.roomId)).result;
assert.equal(settledWon.finalPrice, 1200000);
assert.equal(settledWon.winnerUid, person.uid);

const resellRes = (await member('resellLot', wonRoom.roomId)).result;
assert.equal(resellRes?.success, true);
const resoldRoom = resellRes.newRoom;
assert.equal(resoldRoom.status, 'WAITING');
assert.equal(resoldRoom.startTime, null);
assert.equal(resoldRoom.endTime, null);
assert.equal(resoldRoom.sellerId, person.uid);
assert.equal(resoldRoom.title, '[Tái Niêm Yết] Resell Target Lot');

// Non-seller can deposit & bid once new host (member) starts the resold auction, and new host can settle it
assert.equal((await other('depositEscrow', resoldRoom.roomId)).result?.success, true);
assert.equal((await member('startAuction', resoldRoom.roomId)).result?.status, 'LIVE');
assert.equal((await other('placeBid', resoldRoom.roomId, resoldRoom.startPrice + resoldRoom.stepPrice)).result?.success, true);
const resoldSettled = (await member('settleAuction', resoldRoom.roomId)).result;
assert.equal(resoldSettled.status, 'ENDED');
assert.equal(resoldSettled.finalPrice, resoldRoom.startPrice + resoldRoom.stepPrice);

console.log('SHARED_AUCTION_TEST_PASSED');
