import { notifyWatchlistChange } from '../core/utils.js';

const callerHandledToastActions = new Set([
  'register',
  'placeBid',
  'depositEscrow',
  'topupWallet',
  'withdrawWallet',
]);

export function connectAuctionServer(store) {
  let version = '';
  let generation = 0;
  const memory = store.sharedMemory;
  function apply(payload) {
    if (!payload.values) return;
    memory.clear();
    for (const [key, value] of Object.entries(payload.values)) memory.set(key, value);
    version = payload.version;
  }
  function request(action, args) {
    const xhr = new XMLHttpRequest();
    xhr.open(action ? 'POST' : 'GET', '/api/auction', false);
    if (action) xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send(action ? JSON.stringify({action,args}) : null);
    const response = JSON.parse(xhr.responseText);
    if (xhr.status !== 200) {
      const err = new Error(response.message);
      err.payload = response;
      throw err;
    }
    apply(response);
    return response.result;
  }
  try { request(); } catch {
    document.body.textContent = 'Chưa kết nối được máy chủ đấu giá. Hãy mở địa chỉ do npm run dev hoặc npm run preview cung cấp.';
    throw new Error('Auction API unavailable');
  }
  const actions = ['register','login','logout','recoverLegacyProfile','createRoom','startAuction','settleAuction','cancelAuction','depositEscrow','placeBid','updateProfile','topupWallet','withdrawWallet','toggleWatchlist','markNotifAsRead','markNotifsAsRead','clearNotifications','approveRoom','rejectRoom','toggleUserLock','addCategory','deleteCategory','deleteRoom','resellLot','resetDemoData'];
  for (const action of actions) {
    store[action] = (...args) => {
      generation++;
      try {
        const result = request(action, args);
        store.notify('SERVER_SYNC', {});
        window.renderHeader?.();
        if (action === 'toggleWatchlist' && result && typeof result.added === 'boolean') {
          notifyWatchlistChange(store.getRoom?.(args[0])?.title, result.added);
        }
        return result;
      } catch (error) {
        if (action === 'login') {
          let message = error.message;
          try {
            const legacy = JSON.parse(window.localStorage.getItem(store.STORAGE_KEYS.USERS) || '[]');
            const identifier = String(args[0]).trim().toLowerCase();
            if (legacy.some(user => [user.email, user.paddleId, user.fullName].some(field =>
              field && String(field).toLowerCase() === identifier))) {
              message += ' Trình duyệt này còn lưu hồ sơ trùng thông tin đăng nhập từ bản cũ. Hãy giữ dữ liệu trang để đối chiếu và khôi phục.';
            }
          } catch { /* Storage can be unavailable in private browsing. */ }
          return {success:false, message};
        }
        if (!callerHandledToastActions.has(action)) {
          window.showToast?.('Chưa thực hiện được', error.message, 'error', 4500);
        }
        if (['startAuction','settleAuction','cancelAuction','deleteRoom'].includes(action)) return null;
        return Object.assign({success:false,message:error.message}, error.payload || {});
      }
    };
  }
  for (const action of ['requestPasswordReset','verifyAndResetPassword']) {
    store[action] = () => ({success:false,message:'Khôi phục mật khẩu qua email chưa được cấu hình trên máy chủ.'});
  }
  store.quickLogin = () => null;
  store.paySettlement = () => ({success:false,message:'Máy chủ đã xử lý thanh toán khi chốt phiên.'});
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    const previous = generation;
    try {
      const response = await fetch('/api/auction?version='+encodeURIComponent(version), {cache:'no-store'});
      const payload = await response.json();
      if (response.ok && previous === generation && payload.values) {
        apply(payload);
        store.notify('SERVER_SYNC', {});
        window.renderHeader?.();
      }
      window.dispatchEvent(new CustomEvent('auction-connection',{detail:response.ok}));
    } catch {
      window.dispatchEvent(new CustomEvent('auction-connection',{detail:false}));
    } finally { busy = false; }
  }, 1000);
}
