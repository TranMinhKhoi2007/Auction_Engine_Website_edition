import { buildSync } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const projectRoot = fileURLToPath(new URL('../', import.meta.url));

const adminActions = new Set(['approveRoom','rejectRoom','toggleUserLock','addCategory','deleteCategory','deleteRoom','resetDemoData']);
const hostActions = new Set(['startAuction','settleAuction','cancelAuction']);
const memberActions = new Set(['createRoom','placeBid','depositEscrow','topupWallet','withdrawWallet','updateProfile','toggleWatchlist','markNotifAsRead','markNotifsAsRead','clearNotifications','resellLot']);
const reject = (message, details) => { const err = new Error(message); if (details) err.details = details; throw err; };
function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 32).toString('hex');
}
function publicUser(user) {
  if (!user) return null;
  const {password, ...fields} = user;
  return fields;
}

export function auctionApi(dir = process.env.AUCTION_DATA_DIR || resolve(projectRoot, '.auction-data')) {
  mkdirSync(dir,{recursive:true});
  const backups = resolve(dir, 'backups');
  if (!existsSync(resolve(dir,'auction.sqlite')) && (existsSync(backups) || existsSync(resolve(dir,'state.json')))) {
    throw new Error('Thiếu auction.sqlite trong thư mục dữ liệu cũ. Hãy khôi phục bản sao trước khi chạy lại.');
  }
  const database = new DatabaseSync(resolve(dir,'auction.sqlite'));
  database.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS auction_state (id INTEGER PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)');
  database.exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, uid TEXT NOT NULL)');
  const read = database.prepare('SELECT version,data FROM auction_state WHERE id=1');
  const write = database.prepare('INSERT INTO auction_state VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,data=excluded.data');
  const existing = read.get();
  if (existing) {
    mkdirSync(backups, {recursive:true});
    const snapshot = resolve(backups, new Date().toISOString().slice(0,10) + '.sqlite');
    if (!existsSync(snapshot)) {
      const temporary = snapshot + '.' + randomBytes(8).toString('hex') + '.tmp';
      database.prepare('VACUUM INTO ?').run(temporary);
      renameSync(temporary, snapshot);
    }
  }
  let values = existing ? JSON.parse(existing.data) : {};
  const storage = {
    getItem: key => values[key] ?? null,
    setItem: (key,value) => { values[key] = String(value); },
    removeItem: key => { delete values[key]; }
  };
  const code = buildSync({entryPoints:[resolve(projectRoot, 'src/js/core/state.js')],bundle:true,write:false,format:'iife',platform:'browser'}).outputFiles[0].text;
  const window = {addEventListener() {}};
  runInNewContext(code,{window,localStorage:storage,console,Date,URLSearchParams});
  const core = window.AureliaApp, keys = core.STORAGE_KEYS;
  let revision = existing?.version || 0;
  function save() {
    write.run(++revision,JSON.stringify(values));
  }
  if (!existing) {
    const admin = core.getUsers()[0];
    admin.password = passwordHash(process.env.AUCTION_ADMIN_PASSWORD || admin.password);
    storage.setItem(keys.USERS,JSON.stringify([admin]));
    storage.setItem(keys.ROOMS,JSON.stringify(core.getInitialServerRooms()));

    for (const key of [keys.BIDS,keys.DEPOSITS,keys.AUDIT_LOGS,keys.NOTIFICATIONS,keys.TRANSACTIONS,keys.TRANSACTIONS+'_'+admin.uid]) storage.setItem(key,'[]');
    save();
  }
  function identity(uid) {
    for(const key of ['ae_active_session_user',keys.CURRENT_USER,'AE_V3_CURRENT_USER','AURELIA_LOGGED_OUT','AE_AUTH_LOGGED_OUT']) storage.removeItem(key);
    if(uid) storage.setItem('ae_active_session_user',JSON.stringify({uid}));
  }
  function snapshot(user) {
    const result = {};
    for(const key of [keys.ROOMS,keys.BIDS,keys.DEPOSITS,keys.CATEGORIES]) result[key]=values[key];
    result[keys.USERS]=JSON.stringify(user?.isAdmin ? core.getUsers().map(publicUser) : user ? [publicUser(user)] : []);
    result[keys.AUDIT_LOGS]=user?.isAdmin ? values[keys.AUDIT_LOGS] : '[]';
    result[keys.NOTIFICATIONS]=user ? values[keys.NOTIFICATIONS+'_'+user.uid] || '[]' : '[]';
    if(user) {
      result.ae_active_session_user=JSON.stringify(publicUser(user));
      for(const name of ['WATCHLIST','TRANSACTIONS','VAULT']) {
        const key=keys[name]+'_'+user.uid;
        result[key]=values[key] || '[]';
      }
      if(user.isAdmin) result.adminTransactions=JSON.stringify(Object.entries(values).filter(([key])=>key.startsWith(keys.TRANSACTIONS+'_')).flatMap(([,v])=>JSON.parse(v)).sort((a,b)=>b.timestamp-a.timestamp));
    }
    return result;
  }
  const expire = () => {
    const expired=JSON.parse(values[keys.ROOMS]).filter(r=>r.status==='LIVE' && Date.parse(r.endTime)<=Date.now());
    if(expired.length) {identity(null); for(const r of expired) core.settleAuction(r.roomId);save();}
  };
  return async function middleware(req,res,next) {
    const url = new URL(req.url,'http://localhost');
    if(url.pathname!=='/api/auction') return next();
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json');
    let transaction=false;
    try {
      let body='';
      if(req.method==='POST') {
        if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) reject('Nguồn yêu cầu không hợp lệ.');
        if(!req.headers['content-type']?.startsWith('application/json')) reject('Cần gửi JSON.');
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 4_000_000) reject('Payload too large');
          chunks.push(chunk);
        }
        body = Buffer.concat(chunks).toString('utf8');
      } else if(req.method!=='GET') reject('Phương thức không hợp lệ.');
      database.exec('BEGIN IMMEDIATE');
      transaction=true;
      const latest=read.get();
      values=JSON.parse(latest.data);
      revision=latest.version;
      expire();
      const token=(req.headers.cookie || '').match(/(?:^|;\s*)auction_session=([a-f0-9]+)/)?.[1];
      let user=core.getUser(database.prepare('SELECT uid FROM sessions WHERE token=?').get(token || '')?.uid) || null;
      if(user?.isLocked) user=null;
      identity(user?.uid);
      let result=null;
      if(req.method==='POST') {
        const {action,args=[]}=JSON.parse(body);

        if(action==='logout'){database.prepare('DELETE FROM sessions WHERE token=?').run(token || '');user=null;identity(null);res.setHeader('Set-Cookie','auction_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');}
        else if(action==='register' || action==='login'){
          if(action==='register'){
            const [name,email,password,balance]=args;
            if(typeof name!=='string'||!name.trim()||/[<>"'`]/.test(name+email)||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<6||!Number.isSafeInteger(Number(balance))||Number(balance)<0) reject('Thông tin đăng ký không hợp lệ.');
            result=core.register(name,email,passwordHash(password),balance);
            if(!result.success) reject(result.message);
            user=result.user;
          }else{
            const id=String(args[0]).trim().toLowerCase();
            user=core.getUsers().find(u=>[u.email,u.paddleId,u.fullName,u.mssv,...(u.isAdmin?['admin','superadmin','thang','phamngocthangcr7@gmail.com','thang.pn@auctionengine.vn','thang.pn@aurelia.ch']:[])].some(v=>v && String(v).toLowerCase()===id));
            if(!user || user.isLocked || typeof args[1]!=='string'||!timingSafeEqual(Buffer.from(user.password),Buffer.from(passwordHash(args[1],user.password.split(':')[0])))) reject('Tài khoản hoặc mật khẩu không đúng hoặc tài khoản đã bị khóa.');
          }
          identity(user.uid);
          const session=randomBytes(32).toString('hex');database.prepare('INSERT INTO sessions VALUES (?,?)').run(session,user.uid);
          res.setHeader('Set-Cookie','auction_session='+session+'; HttpOnly; SameSite=Lax; Path=/');
          result={success:true,user:publicUser(user)};
        } else if (action === 'recoverLegacyProfile') {
          const legacy = args[0];
          if (!user?.isAdmin || legacy?.uid !== user.uid || legacy.paddleId !== user.paddleId) reject('Hồ sơ cũ không khớp tài khoản quản trị.');
          const marker = 'recovered_profile_' + user.uid;
          if (values[marker]) reject('Hồ sơ này đã được khôi phục.');
          const {walletAvailable, avatar} = legacy;
          if (!Number.isSafeInteger(walletAvailable) || walletAvailable < 0 || legacy.walletEscrow !== 0 ||
              user.walletEscrow !== 0 || user.walletAvailable !== 25000000000 || core.getTransactions().length ||
              user.avatar !== 'assets/images/user_thang.webp') reject('Ví hoặc ảnh đã thay đổi. Cần đối chiếu thủ công để giữ dữ liệu mới.');
          if (typeof avatar !== 'string' || !/^(?:data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https:\/\/images\.unsplash\.com\/[A-Za-z0-9?&=._%/-]+|assets\/images\/[\w.-]+)$/.test(avatar)) reject('Ảnh cũ chưa được hỗ trợ.');
          const profile = core.updateProfile({avatar});
          if (!profile.success) reject(profile.message);
          const delta = walletAvailable - user.walletAvailable;
          if (delta) {
            const adjustment = core.changeWalletBalance(delta > 0 ? 'TOPUP' : 'WITHDRAW', Math.abs(delta), 'Đối chiếu số dư từ bản cũ');
            if (!adjustment.success) reject(adjustment.message);
          }
          values[marker] = new Date().toISOString();
          core.logAuditEvent(action, 'Khôi phục ảnh và đối chiếu số dư', user.fullName);
          user = core.getUser(user.uid);
          result = {success:true};
        } else {
          if(!user) reject('Vui lòng đăng nhập.');
          if(adminActions.has(action)){if(!user.isAdmin || (action==='toggleUserLock' && args[0]===user.uid)) reject(action==='resetDemoData'?'Chỉ tài khoản Quản trị viên (Admin) mới có quyền khôi phục các phiên đấu giá.':'Thao tác quản trị không hợp lệ.');}
          else if(hostActions.has(action)){
            const room=core.getRoom(args[0]);
            if(!room || (room.sellerId!==user.uid && !user.isAdmin)) reject('Chỉ chủ phòng có thể điều hành phiên.');
            if(action==='startAuction' && !['WAITING','PENDING_APPROVAL'].includes(room.status)) reject('Phiên không ở trạng thái chờ.');
            if(action==='settleAuction' && ['WAITING','PENDING_APPROVAL'].includes(room.status)) reject('Phiên chưa mở.');
          }else if(!memberActions.has(action)) reject('Thao tác không được hỗ trợ.');
          if(['depositEscrow','placeBid'].includes(action)){
            const room=core.getRoom(args[0]);
            if(!room || room.sellerId===user.uid || (action==='depositEscrow' ? !['WAITING','PENDING_APPROVAL','LIVE'].includes(room.status) : !['WAITING','LIVE'].includes(room.status))) reject('Không thể tham gia phiên này.');
          }
          if(action==='resellLot'){const wonRoom=core.getRoom(args[0]); if(!wonRoom || wonRoom.status!=='ENDED' || (wonRoom.winnerUid!==user.uid && wonRoom.leaderUid!==user.uid)) reject('Tài sản chưa thuộc tài khoản này.');}
          if(action==='deleteRoom' && core.getDeposits(args[0]).length) reject('Không thể xóa phiên đã có ký quỹ.');
          if(['approveRoom','rejectRoom'].includes(action) && !JSON.parse(values[keys.ROOMS]).some(r=>r.roomId===args[0] && r.status==='PENDING_APPROVAL')) reject('Phiên không chờ duyệt.');
          const count=({placeBid:2,rejectRoom:2,cancelAuction:2,resetDemoData:0})[action] ?? 1;
          const clean=args.slice(0,count);
          const validate = value => {
            if (typeof value === 'string' && /[<>"'`\\]/.test(value)) reject('Dữ liệu chứa ký tự không hợp lệ.');
            if (value && typeof value === 'object') Object.entries(value).forEach(([k,v])=>{validate(k);validate(v);});
          };
          clean.forEach(validate);
          if(action==='createRoom' && (!Number.isSafeInteger(clean[0]?.startPrice)||clean[0].startPrice<=0||!Number.isSafeInteger(clean[0].stepPrice)||clean[0].stepPrice<=0)) reject('Giá khởi điểm hoặc bước giá không hợp lệ.');
          if(action==='placeBid' && !Number.isSafeInteger(clean[1])) reject('Giá không hợp lệ.');
          // per-user notifications synced directly via addNotificationForUser
          result=core[action](...clean);
          // no post-action overwrite of per-user notifications
          if(result?.success===false){const {success: _s, message: errMsg, ...details}=result; reject(errMsg, details);}
          if(action==='updateProfile') result={success:true,user:publicUser(core.getCurrentUser())};
          core.logAuditEvent(action,String(args[0]?.title || (typeof args[0]==='string'?args[0]:'')),user.fullName);
          user=core.getUser(user.uid);
        }
        identity(null);save();
      }
      const version=revision+'-'+(user?.uid||'guest');
      database.exec('COMMIT');
      transaction=false;
      res.end(JSON.stringify({version,result,values:url.searchParams.get('version')===version?undefined:snapshot(user)}));
    }catch(e){if(transaction) database.exec('ROLLBACK');res.statusCode=400;res.end(JSON.stringify(Object.assign({},e.details||{},{message:e.message})));}
  };
}
