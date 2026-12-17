import { buildSync } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeDashboardAlerts } from '../src/js/core/adminAnalytics.js';
import { getLotStatus } from '../src/js/core/seed-data.js';
const projectRoot = fileURLToPath(new URL('../', import.meta.url));

const adminActions = new Set(['approveRoom','rejectRoom','toggleUserLock','addCategory','deleteCategory','deleteRoom','resetDemoData']);
const hostActions = new Set(['startAuction','settleAuction','cancelAuction']);
const memberActions = new Set(['createRoom','placeBid','depositEscrow','topupWallet','updateProfile','toggleWatchlist','markNotifAsRead','markNotifsAsRead','clearNotifications','resellLot']);
const AUDITED_API_ACTIONS = new Set([
  'createRoom',
  'startAuction',
  'settleAuction',
  'cancelAuction',
  'addCategory',
  'deleteCategory',
  'resetDemoData'
]);
const NOISY_AUDIT_ACTIONS = new Set([
  'toggleWatchlist',
  'markNotifAsRead',
  'markNotifsAsRead',
  'clearNotifications',
  'updateProfile',
  'topupWallet',
  'TOPUP_WALLET',
  'depositEscrow',
  'DEPOSIT_ESCROW',
  'placeBid',
  'PLACE_BID'
]);
const AUDIT_VERB = {
  createRoom: 'đã tạo phiên',
  approveRoom: 'đã duyệt phiên',
  rejectRoom: 'đã từ chối phiên',
  deleteRoom: 'đã xóa phiên',
  startAuction: 'đã mở sàn phiên',
  settleAuction: 'đã chốt phiên',
  cancelAuction: 'đã hủy phiên',
  resellLot: 'đã tái niêm yết phiên',
  toggleUserLock: 'đã cập nhật trạng thái tài khoản',
  addCategory: 'đã thêm danh mục',
  deleteCategory: 'đã xóa danh mục',
  resetDemoData: 'đã khôi phục dữ liệu mẫu'
};
const canResetDemo = (user) => {
  if (!user) return false;
  const isAdminRole = user.isAdmin === true || user.role === 'admin';
  if (!isAdminRole) return false;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes('resetDemo') || user.permissions.includes('RESET_DEMO');
  }
  if (user.permissions && typeof user.permissions === 'object') {
    return user.permissions.resetDemo === true;
  }
  if (user.canResetDemo === false) return false;
  return true;
};
const reject = (message, details, statusCode = 400) => { const err = new Error(message); if (details) err.details = details; err.statusCode = statusCode; throw err; };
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
  database.exec('CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, created_at INTEGER NOT NULL)');
  const read = database.prepare('SELECT version,data FROM auction_state WHERE id=1');
  const readVersion = database.prepare('SELECT version FROM auction_state WHERE id=1');
  const readSessionUid = database.prepare('SELECT uid FROM sessions WHERE token=?');
  const write = database.prepare('INSERT INTO auction_state VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,data=excluded.data');
  const readMedia = database.prepare('SELECT mime,data FROM media WHERE id=?');
  const insertMedia = database.prepare('INSERT INTO media (id,mime,data,created_at) VALUES (?,?,?,?)');
  const listMediaMeta = database.prepare('SELECT id,created_at FROM media');
  const deleteMediaById = database.prepare('DELETE FROM media WHERE id=?');
  const ALLOWED_MEDIA_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const MAX_MEDIA_BYTES = 3_000_000;
  const MAX_ROOM_IMAGES = 5;
  const MEDIA_DATA_URL_RE = /^data:(image\/(?:jpeg|jpg|pjpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i;
  const MEDIA_PATH_RE = /^\/api\/media\/(img-[a-f0-9]{16,32})$/;
  const normalizeMediaMime = (raw) => {
    const clean = String(raw || '').split(';')[0].trim().toLowerCase();
    return (clean === 'image/jpg' || clean === 'image/pjpeg') ? 'image/jpeg' : clean;
  };
  function storeMediaBuffer(mime, buf) {
    const normMime = normalizeMediaMime(mime);
    if (!ALLOWED_MEDIA_MIMES.has(normMime)) reject('Định dạng ảnh không hỗ trợ (chỉ chấp nhận JPG, PNG, WebP).');
    if (!buf || !buf.length) reject('Tệp hình ảnh trống.');
    if (buf.length > MAX_MEDIA_BYTES) reject('Dung lượng ảnh sau nén vượt quá 3MB.');
    const id = 'img-' + randomBytes(12).toString('hex');
    insertMedia.run(id, normMime, buf, Date.now());
    return { id, url: '/api/media/' + id, mime: normMime, bytes: buf.length };
  }
  function extractDataUrlToMedia(rawUrl) {
    if (typeof rawUrl !== 'string') return rawUrl;
    const match = MEDIA_DATA_URL_RE.exec(rawUrl.trim());
    if (!match) return rawUrl;
    const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    return storeMediaBuffer(match[1], buf).url;
  }
  function collectMediaIdsFromText(text) {
    const ids = new Set();
    const refRe = /\/api\/media\/(img-[a-f0-9]{16,32})/g;
    let m;
    while ((m = refRe.exec(String(text || ''))) !== null) ids.add(m[1]);
    return ids;
  }
  function cleanupOrphanedMedia(candidateUrls = [], purgeAllUnreferenced = false) {
    try {
      const referenced = collectMediaIdsFromText(JSON.stringify(values));
      const candidateIds = new Set();
      for (const u of candidateUrls) {
        const m = MEDIA_PATH_RE.exec(String(u || '').trim());
        if (m) candidateIds.add(m[1]);
      }
      const graceCutoff = Date.now() - 10 * 60 * 1000;
      for (const row of listMediaMeta.all()) {
        if (referenced.has(row.id)) continue;
        if (purgeAllUnreferenced || candidateIds.has(row.id) || Number(row.created_at || 0) < graceCutoff) {
          deleteMediaById.run(row.id);
        }
      }
    } catch { /* Non-fatal housekeeping */ }
  }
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
  let nextExpiryAt = Infinity;
  function refreshExpiryCache() {
    let minEnd = Infinity;
    try {
      const rooms = JSON.parse(values[keys.ROOMS] || '[]');
      for (const r of rooms) {
        if (r && r.status === 'LIVE' && r.endTime) {
          const ts = Date.parse(r.endTime);
          if (!Number.isNaN(ts) && ts < minEnd) minEnd = ts;
        }
      }
    } catch { /* Non-fatal */ }
    nextExpiryAt = minEnd;
  }
  function save() {
    write.run(++revision,JSON.stringify(values));
    refreshExpiryCache();
  }
  if (!existing) {
    const admin = core.getUsers()[0];
    admin.password = passwordHash(process.env.AUCTION_ADMIN_PASSWORD || admin.password);
    storage.setItem(keys.USERS,JSON.stringify([admin]));
    storage.setItem(keys.ROOMS,JSON.stringify(core.getInitialServerRooms()));

    for (const key of [keys.BIDS,keys.DEPOSITS,keys.AUDIT_LOGS,keys.NOTIFICATIONS,keys.TRANSACTIONS,keys.TRANSACTIONS+'_'+admin.uid]) storage.setItem(key,'[]');
    save();
  } else {
    // Startup hygiene: purge legacy self-owned or deleted rooms from watchlists & room likedBy,
    // and migrate legacy inline base64 data:image/* in rooms/vaults to /api/media/*
    let dirty = false;
    for (const u of core.getUsers()) {
      if (!u?.uid) continue;
      const wlKey = keys.WATCHLIST + '_' + u.uid;
      const before = values[wlKey];
      const cleaned = core.getWatchlist(u.uid);
      if (before && values[wlKey] !== before) dirty = true;
      else if (!before && cleaned.length) dirty = true;
    }
    const migratedUrlMap = new Map();
    const migrateDataUrl = (raw) => {
      if (typeof raw !== 'string') return raw;
      const trimmed = raw.trim();
      if (!MEDIA_DATA_URL_RE.test(trimmed)) return raw;
      if (migratedUrlMap.has(trimmed)) return migratedUrlMap.get(trimmed);
      try {
        const storedUrl = extractDataUrlToMedia(trimmed);
        migratedUrlMap.set(trimmed, storedUrl);
        return storedUrl;
      } catch {
        return raw;
      }
    };
    let roomsList = [];
    try {
      const parsedRooms = JSON.parse(values[keys.ROOMS] || '[]');
      roomsList = Array.isArray(parsedRooms) ? parsedRooms : [];
    } catch {
      roomsList = [];
    }
    let roomsDirty = false;
    let startupTx = false;
    const ensureStartupTx = () => {
      if (!startupTx) {
        database.exec('BEGIN IMMEDIATE');
        startupTx = true;
      }
    };
    try {
      for (const r of roomsList) {
        if (r?.sellerId && Array.isArray(r.likedBy) && r.likedBy.some(uid => String(uid) === String(r.sellerId))) {
          r.likedBy = r.likedBy.filter(uid => String(uid) !== String(r.sellerId));
          r.likesCount = (typeof r.baseLikes === 'number' && !Number.isNaN(r.baseLikes) ? r.baseLikes : 0) + r.likedBy.length;
          roomsDirty = true;
        }
        if (typeof r?.image === 'string' && MEDIA_DATA_URL_RE.test(r.image.trim())) {
          ensureStartupTx();
          const nextImg = migrateDataUrl(r.image);
          if (nextImg !== r.image) {
            r.image = nextImg;
            roomsDirty = true;
          }
        }
        if (typeof r?.thumbnail === 'string' && MEDIA_DATA_URL_RE.test(r.thumbnail.trim())) {
          ensureStartupTx();
          const nextThumb = migrateDataUrl(r.thumbnail);
          if (nextThumb !== r.thumbnail) {
            r.thumbnail = nextThumb;
            roomsDirty = true;
          }
        }
        if (Array.isArray(r?.images)) {
          let imgsChanged = false;
          const nextImgs = r.images.map((img) => {
            if (typeof img === 'string' && MEDIA_DATA_URL_RE.test(img.trim())) {
              ensureStartupTx();
              const nextImg = migrateDataUrl(img);
              if (nextImg !== img) imgsChanged = true;
              return nextImg;
            }
            return img;
          });
          if (imgsChanged) {
            r.images = nextImgs;
            if (!r.image && nextImgs[0]) r.image = nextImgs[0];
            roomsDirty = true;
          }
        }
      }
      if (roomsDirty) {
        storage.setItem(keys.ROOMS, JSON.stringify(roomsList));
        dirty = true;
      }
      const vaultPrefix = keys.VAULT + '_';
      for (const key of Object.keys(values)) {
        if (!key.startsWith(vaultPrefix)) continue;
        let items;
        try { items = JSON.parse(values[key] || '[]'); } catch { continue; }
        if (!Array.isArray(items) || !items.length) continue;
        let vaultDirty = false;
        for (const item of items) {
          if (typeof item?.image === 'string' && MEDIA_DATA_URL_RE.test(item.image.trim())) {
            ensureStartupTx();
            const nextImg = migrateDataUrl(item.image);
            if (nextImg !== item.image) {
              item.image = nextImg;
              vaultDirty = true;
            }
          }
          if (typeof item?.thumbnail === 'string' && MEDIA_DATA_URL_RE.test(item.thumbnail.trim())) {
            ensureStartupTx();
            const nextThumb = migrateDataUrl(item.thumbnail);
            if (nextThumb !== item.thumbnail) {
              item.thumbnail = nextThumb;
              vaultDirty = true;
            }
          }
          if (Array.isArray(item?.images)) {
            let imgsChanged = false;
            const nextImgs = item.images.map((img) => {
              if (typeof img === 'string' && MEDIA_DATA_URL_RE.test(img.trim())) {
                ensureStartupTx();
                const nextImg = migrateDataUrl(img);
                if (nextImg !== img) imgsChanged = true;
                return nextImg;
              }
              return img;
            });
            if (imgsChanged) {
              item.images = nextImgs;
              vaultDirty = true;
            }
          }
        }
        if (vaultDirty) {
          values[key] = JSON.stringify(items);
          dirty = true;
        }
      }
      if (dirty) {
        ensureStartupTx();
        save();
      }
      // Startup hygiene: purge legacy noisy/redundant audit logs (UI noise & ledger/bid duplicates)
      if (values[keys.AUDIT_LOGS]) {
        try {
          const rawAudit = JSON.parse(values[keys.AUDIT_LOGS] || '[]');
          if (Array.isArray(rawAudit)) {
            const cleanedAudit = rawAudit.filter((entry) => {
              if (!entry) return false;
              const act = String(entry.action || '');
              return !NOISY_AUDIT_ACTIONS.has(act);
            });
            if (cleanedAudit.length !== rawAudit.length) {
              ensureStartupTx();
              values[keys.AUDIT_LOGS] = JSON.stringify(cleanedAudit);
              save();
            }
          }
        } catch { /* Non-fatal */ }
      }
      if (startupTx) {
        database.exec('COMMIT');
        startupTx = false;
      }
    } catch (e) {
      if (startupTx) database.exec('ROLLBACK');
      throw e;
    }
    refreshExpiryCache();
  }
  function identity(uid) {
    for(const key of ['ae_active_session_user',keys.CURRENT_USER,'AE_V3_CURRENT_USER','AURELIA_LOGGED_OUT','AE_AUTH_LOGGED_OUT']) storage.removeItem(key);
    if(uid) storage.setItem('ae_active_session_user',JSON.stringify({uid}));
  }
  function collectAdminTransactions() {
    const prefix = keys.TRANSACTIONS + '_';
    const all = [];
    for (const [key, raw] of Object.entries(values)) {
      if (!key.startsWith(prefix)) continue;
      const keyUid = key.slice(prefix.length);
      let list;
      try { list = JSON.parse(raw || '[]'); } catch { continue; }
      if (!Array.isArray(list)) continue;
      for (const tx of list) {
        if (!tx || typeof tx !== 'object') continue;
        all.push(tx.uid ? tx : { ...tx, uid: keyUid });
      }
    }
    return all.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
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
        result[key]=name==='WATCHLIST' ? JSON.stringify(core.getWatchlist(user.uid)) : (values[key] || '[]');
      }
      if(user.isAdmin) result.adminTransactions=JSON.stringify(collectAdminTransactions());
    }
    return result;
  }
  const expire = () => {
    if (Date.now() < nextExpiryAt) return false;
    const expired=JSON.parse(values[keys.ROOMS] || '[]').filter(r=>r.status==='LIVE' && Date.parse(r.endTime)<=Date.now());
    if(expired.length) {
      identity(null);
      for(const r of expired) {
        core.settleAuction(r.roomId);
        core.logAuditEvent('AUCTION_SETTLED', `tự động chốt phiên "${r.title || r.roomId}" khi hết giờ`, 'Hệ thống', {
          targetTitle: r.title || '',
          targetId: r.roomId || '',
          targetPin: r.roomPin || '',
          isTechnical: false
        });
      }
      save();
      return true;
    }
    refreshExpiryCache();
    return false;
  };
  return async function middleware(req,res,next) {
    const url = new URL(req.url,'http://localhost');
    const mediaGetMatch = req.method === 'GET' ? MEDIA_PATH_RE.exec(url.pathname) : null;
    if (mediaGetMatch) {
      const row = readMedia.get(mediaGetMatch[1]);
      if (!row || !row.data) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({ message: 'Không tìm thấy hình ảnh.' }));
        return;
      }
      const payloadBuf = Buffer.from(row.data);
      res.statusCode = 200;
      res.setHeader('Content-Type', row.mime);
      res.setHeader('Content-Length', String(payloadBuf.byteLength));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.end(payloadBuf);
      return;
    }
    const isMediaPost = req.method === 'POST' && url.pathname === '/api/media';
    if (isMediaPost) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      let mediaTx = false;
      try {
        if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) reject('Nguồn yêu cầu không hợp lệ.');
        const contentType = String(req.headers['content-type'] || '').toLowerCase();
        const chunks = [];
        let bytes = 0;
        const limitBytes = contentType.startsWith('application/json') ? 4_200_000 : MAX_MEDIA_BYTES;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > limitBytes) reject('Dung lượng ảnh vượt quá giới hạn cho phép.', null, 413);
          chunks.push(chunk);
        }
        const rawBuf = Buffer.concat(chunks);
        let parsedMime = '';
        let imageBuf = null;
        if (contentType.startsWith('application/json')) {
          const parsed = JSON.parse(rawBuf.toString('utf8'));
          const dataUrl = String(parsed?.dataUrl || '').trim();
          const match = MEDIA_DATA_URL_RE.exec(dataUrl);
          if (!match) reject('Dữ liệu ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WebP).');
          parsedMime = match[1];
          imageBuf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
        } else {
          parsedMime = normalizeMediaMime(contentType);
          if (!ALLOWED_MEDIA_MIMES.has(parsedMime)) reject('Định dạng ảnh không hỗ trợ (chỉ chấp nhận JPG, PNG, WebP).');
          imageBuf = rawBuf;
        }
        database.exec('BEGIN IMMEDIATE');
        mediaTx = true;
        const latest = read.get();
        values = JSON.parse(latest.data);
        const token = (req.headers.cookie || '').match(/(?:^|;\s*)auction_session=([a-f0-9]+)/)?.[1];
        const uid = database.prepare('SELECT uid FROM sessions WHERE token=?').get(token || '')?.uid;
        const authedUser = uid ? core.getUser(uid) : null;
        if (!authedUser || authedUser.isLocked) reject('Vui lòng đăng nhập để tải ảnh lên.', null, 401);
        const stored = storeMediaBuffer(parsedMime, imageBuf);
        database.exec('COMMIT');
        mediaTx = false;
        res.statusCode = 200;
        res.end(JSON.stringify(stored));
        return;
      } catch (e) {
        if (mediaTx) database.exec('ROLLBACK');
        res.statusCode = e.statusCode || 400;
        res.end(JSON.stringify({ message: e.message || 'Không thể lưu hình ảnh.' }));
        return;
      }
    }
    const isAlertsGet = req.method === 'GET' && url.pathname === '/admin/dashboard/alerts';
    if(url.pathname!=='/api/auction' && !isAlertsGet) return next();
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
      const token=(req.headers.cookie || '').match(/(?:^|;\s*)auction_session=([a-f0-9]+)/)?.[1];
      if(req.method==='GET') {
        const verRow = readVersion.get();
        if (!verRow || verRow.version !== revision) {
          const latest = read.get();
          values = JSON.parse(latest.data);
          revision = latest.version;
          refreshExpiryCache();
        }
        if (Date.now() >= nextExpiryAt) {
          database.exec('BEGIN IMMEDIATE');
          transaction = true;
          const latest = read.get();
          values = JSON.parse(latest.data);
          revision = latest.version;
          refreshExpiryCache();
          expire();
          database.exec('COMMIT');
          transaction = false;
        }
        let user = core.getUser(readSessionUid.get(token || '')?.uid) || null;
        if (user?.isLocked) user = null;
        if (isAlertsGet) {
          if (!user?.isAdmin) {
            res.statusCode = 403;
            res.end(JSON.stringify({ message: 'Yêu cầu quyền quản trị viên.' }));
            return;
          }
          const allTxs = collectAdminTransactions();
          const alerts = computeDashboardAlerts({
            rooms: core.getRooms(),
            txs: allTxs,
            deposits: core.getDeposits(),
            getLotStatus
          });
          res.end(JSON.stringify({ alerts }));
          return;
        }
        const version = revision + '-' + (user?.uid || 'guest');
        res.end(JSON.stringify({ version, result: null, values: url.searchParams.get('version') === version ? undefined : snapshot(user) }));
        return;
      }
      database.exec('BEGIN IMMEDIATE');
      transaction=true;
      const latest=read.get();
      values=JSON.parse(latest.data);
      revision=latest.version;
      refreshExpiryCache();
      expire();
      let user=core.getUser(readSessionUid.get(token || '')?.uid) || null;
      if(user?.isLocked) user=null;
      identity(user?.uid);
      let result=null;
      if(req.method==='POST') {
        const {action,args=[]}=JSON.parse(body);
        let deletedMediaCandidates = [];

        if(action==='logout'){
          const logoutUser = user;
          database.prepare('DELETE FROM sessions WHERE token=?').run(token || '');
          if (logoutUser) {
            core.logAuditEvent('USER_LOGOUT', `đã đăng xuất tài khoản "${logoutUser.fullName}"`, logoutUser.fullName, {
              targetTitle: logoutUser.fullName,
              targetId: logoutUser.uid,
              targetPaddleId: logoutUser.paddleId || '',
              actorUid: logoutUser.uid,
              isTechnical: false
            });
          }
          user=null;identity(null);
          res.setHeader('Set-Cookie','auction_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
        }
        else if(action==='register' || action==='login'){
          if(action==='register'){
            const [name,email,password,balance]=args;
            if(typeof name!=='string'||!name.trim()||/[<>"'`]/.test(name+email)||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<6||!Number.isSafeInteger(Number(balance) || 0)||(Number(balance) || 0)<0) reject('Thông tin đăng ký không hợp lệ.');
            result=core.register(name,email,passwordHash(password),Number(balance) || 0);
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
          if (action === 'register') {
            core.logAuditEvent('USER_REGISTER', `đã đăng ký tài khoản "${user.fullName}"`, user.fullName, {
              targetTitle: user.fullName,
              targetId: user.uid,
              targetPaddleId: user.paddleId || '',
              actorUid: user.uid,
              isTechnical: false
            });
          } else if (action === 'login') {
            const loginAction = user.isAdmin ? 'ADMIN_LOGIN' : 'USER_LOGIN';
            const loginDetail = user.isAdmin
              ? 'đã đăng nhập khu vực quản trị'
              : `đã đăng nhập tài khoản "${user.fullName}"`;
            core.logAuditEvent(loginAction, loginDetail, user.fullName, {
              targetTitle: user.fullName,
              targetId: user.uid,
              targetPaddleId: user.paddleId || '',
              actorUid: user.uid,
              isTechnical: false
            });
          }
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
          if(adminActions.has(action)){
            const lockTargetUser = action === 'toggleUserLock' ? core.getUser(args[0]) : null;
            if (action === 'resetDemoData' && !canResetDemo(user)) {
              reject('Chỉ Quản trị viên có quyền khôi phục dữ liệu demo mới có thể thực hiện thao tác này.', null, 403);
            }
            if(!user.isAdmin || (action==='toggleUserLock' && (args[0]===user.uid || lockTargetUser?.isAdmin || lockTargetUser?.role==='admin'))) reject(action==='resetDemoData'?'Chỉ tài khoản Quản trị viên (Admin) mới có quyền khôi phục các phiên đấu giá.':(action==='toggleUserLock'?'Không thể khóa tài khoản quản trị viên hoặc chính mình.':'Thao tác quản trị không hợp lệ.'));
          }
          else if(hostActions.has(action)){
            const room=core.getRoom(args[0]);
            if(!room || (room.sellerId!==user.uid && !user.isAdmin)) reject('Chỉ chủ phòng có thể điều hành phiên.');
            if(action==='startAuction' && room.status!=='WAITING') reject(room.status==='PENDING_APPROVAL'?'Phiên đang chờ Quản trị viên phê duyệt, chưa thể bắt đầu.':'Phiên không ở trạng thái chờ.');
            if(action==='settleAuction' && ['WAITING','PENDING_APPROVAL','REJECTED'].includes(room.status)) reject('Phiên chưa mở.');
          }else if(!memberActions.has(action)) reject('Thao tác không được hỗ trợ.');
          if(['depositEscrow','placeBid'].includes(action)){
            const room=core.getRoom(args[0]);
            if(!room || room.sellerId===user.uid || (action==='depositEscrow' ? !['WAITING','LIVE'].includes(room.status) : room.status!=='LIVE')) reject(room && room.status==='PENDING_APPROVAL'?'Phiên đang chờ Quản trị viên phê duyệt, chưa thể tham gia.':'Không thể tham gia phiên này.');
          }
          if(action==='toggleWatchlist'){const room=core.getRoom(args[0]); if(!room) reject('Không tìm thấy phiên đấu giá.',null,400); if(room.sellerId && String(room.sellerId)===String(user.uid)) reject('Bạn không thể tự theo dõi phiên đấu giá do chính mình tạo.',null,403);}
          if(action==='resellLot'){
            const targetRoom=core.getRoom(args[0]);
            const canBuyerResell=Boolean(targetRoom && targetRoom.status==='ENDED' && (targetRoom.winnerUid===user.uid || targetRoom.leaderUid===user.uid) && !targetRoom.resoldSoldRoomId && core.getUserInventory(user.uid).some(it=>it.roomId===targetRoom.roomId));
            const canSellerRelistUnsold=Boolean(targetRoom && targetRoom.status==='ENDED' && String(targetRoom.sellerId)===String(user.uid) && (targetRoom.settleOutcome==='NO_BIDS' || targetRoom.settleOutcome==='CANCELLED' || targetRoom.settleOutcome==='PAYMENT_DEFAULT' || !targetRoom.winnerUid));
            if(!canBuyerResell && !canSellerRelistUnsold) reject('Tài sản không còn thuộc kho đồ của tài khoản này.');
            if(canSellerRelistUnsold && !canBuyerResell && core.isRoomRelistSold(targetRoom.roomId)) reject('Tài sản này đã được bán lại thành công ở phiên tái niêm yết trước đó.');
            const activeResell = core.getActiveResellForRoom(targetRoom.roomId);
            if(activeResell) reject('Vật phẩm này đang có phiên tái niêm yết (#' + (activeResell.roomPin || activeResell.roomId) + ') trên sàn, không thể đăng bán lại trùng lặp.');
          }
          if(action==='deleteRoom' && core.getDeposits(args[0]).length) reject('Không thể xóa phiên đã có ký quỹ.');
          if(action==='approveRoom' && !JSON.parse(values[keys.ROOMS]).some(r=>r.roomId===args[0] && ['PENDING_APPROVAL','REJECTED'].includes(r.status))) reject('Phiên không ở trạng thái có thể phê duyệt.');
          if(action==='rejectRoom' && !JSON.parse(values[keys.ROOMS]).some(r=>r.roomId===args[0] && r.status==='PENDING_APPROVAL')) reject('Chỉ có thể từ chối phiên đang chờ duyệt.');
          const count=({placeBid:2,rejectRoom:2,cancelAuction:2,toggleUserLock:2,resellLot:2,resetDemoData:0})[action] ?? 1;
          const clean=args.slice(0,count);
          const validate = value => {
            if (typeof value === 'string' && /[<>"'`\\]/.test(value)) reject('Dữ liệu chứa ký tự không hợp lệ.');
            if (value && typeof value === 'object') Object.entries(value).forEach(([k,v])=>{validate(k);validate(v);});
          };
          clean.forEach(validate);
          if(action==='createRoom' && clean[0] && typeof clean[0]==='object'){
            let normalizedImages = clean[0].images;
            if (Array.isArray(normalizedImages)) {
              normalizedImages = normalizedImages
                .map((item) => (typeof item === 'string' ? item.trim() : ''))
                .filter(Boolean);
              if (normalizedImages.length > MAX_ROOM_IMAGES) {
                reject(`Tối đa ${MAX_ROOM_IMAGES} hình ảnh cho mỗi phiên đấu giá.`);
              }
              normalizedImages = normalizedImages.map((imgSrc) => extractDataUrlToMedia(imgSrc));
            }
            clean[0] = {
              ...clean[0],
              images: normalizedImages,
              startPrice: Number(clean[0].startPrice),
              stepPrice: Number(clean[0].stepPrice)
            };
          }
          if(action==='createRoom' && (!Number.isSafeInteger(clean[0]?.startPrice)||clean[0].startPrice<=0||!Number.isSafeInteger(clean[0].stepPrice)||clean[0].stepPrice<=0)) reject('Giá khởi điểm hoặc bước giá không hợp lệ.');
          if(action==='resellLot' && clean[1] && typeof clean[1]==='object'){
            const nextOpts = {};
            if (clean[1].startPrice !== undefined && clean[1].startPrice !== null && clean[1].startPrice !== '') {
              nextOpts.startPrice = Number(clean[1].startPrice);
            }
            if (clean[1].stepPrice !== undefined && clean[1].stepPrice !== null && clean[1].stepPrice !== '') {
              nextOpts.stepPrice = Number(clean[1].stepPrice);
            }
            if (clean[1].durationSeconds !== undefined && clean[1].durationSeconds !== null && clean[1].durationSeconds !== '') {
              nextOpts.durationSeconds = Number(clean[1].durationSeconds);
            }
            clean[1] = nextOpts;
          }
          if(action==='placeBid') clean[1] = Number(clean[1]);
          if(action==='placeBid' && (!Number.isSafeInteger(clean[1]) || clean[1]<=0)) reject('Giá không hợp lệ.');
          if(action==='topupWallet') clean[0] = Number(clean[0]) || 0;
          // per-user notifications synced directly via addNotificationForUser
          const preRoom = typeof clean[0] === 'string' ? core.getRoom(clean[0]) : null;
          const preUser = typeof clean[0] === 'string' ? core.getUser(clean[0]) : null;
          const preCat = typeof clean[0] === 'string' && action === 'deleteCategory'
            ? (core.getCategories().find((c) => c.slug === clean[0] || c.name === clean[0]) || null)
            : null;
          const preNotif = typeof clean[0] === 'string' && action === 'markNotifAsRead'
            ? (core.getNotifications(user.uid).find((n) => n.id === clean[0]) || null)
            : null;
          if(action==='deleteRoom' && Array.isArray(preRoom?.images)) {
            deletedMediaCandidates = preRoom.images.slice();
          }
          result=core[action](...clean);
          // no post-action overwrite of per-user notifications
          if(result?.success===false){const {success: _s, message: errMsg, ...details}=result; reject(errMsg, details);}
          if(action==='updateProfile') result={success:true,user:publicUser(core.getCurrentUser())};
          const targetTitle = String(
            result?.category?.name ||
            clean[0]?.title ||
            clean[0]?.name ||
            preRoom?.title ||
            preUser?.fullName ||
            preCat?.name ||
            preNotif?.title ||
            result?.newRoom?.title ||
            result?.room?.title ||
            ''
          ).trim();
          const targetId = String(
            result?.category?.slug ||
            clean[0]?.slug ||
            (typeof clean[0] === 'string' ? clean[0] : '') ||
            result?.room?.roomId ||
            result?.newRoom?.roomId ||
            ''
          ).trim();
          const targetPin = String(
            preRoom?.roomPin ||
            result?.room?.roomPin ||
            result?.newRoom?.roomPin ||
            ''
          ).trim();
          const amount = action === 'placeBid'
            ? (Number(clean[1]) || 0)
            : action === 'topupWallet'
              ? (Number(clean[0]) || 0)
              : action === 'depositEscrow'
                ? (Number(preRoom?.depositAmount) || Math.round((Number(preRoom?.startPrice) || 0) * 0.1))
                : 0;
          const coreAlreadyLogged = new Set(['approveRoom', 'rejectRoom', 'toggleUserLock', 'resellLot', 'deleteRoom']);
          if (!coreAlreadyLogged.has(action) && AUDITED_API_ACTIONS.has(action)) {
            const verb = AUDIT_VERB[action];
            const cancelReason = action === 'cancelAuction' ? String(clean[1] || '').trim() : '';
            const baseDetail = verb
              ? (targetTitle ? `${verb} "${targetTitle}"` : verb)
              : (targetTitle || 'Hoạt động hệ thống');
            const readableDetail = cancelReason ? `${baseDetail} (${cancelReason})` : baseDetail;
            core.logAuditEvent(action, readableDetail, user.fullName, {
              targetTitle,
              targetId,
              targetPin,
              reason: cancelReason,
              actorUid: user.uid,
              isTechnical: false
            });
          }
          if (action === 'resetDemoData') {
            for (const k of Object.keys(values)) {
              if (
                k.startsWith(keys.TRANSACTIONS + '_') ||
                k.startsWith(keys.VAULT + '_') ||
                k.startsWith(keys.NOTIFICATIONS + '_')
              ) {
                values[k] = '[]';
              }
            }
          }
          user=core.getUser(user.uid);
        }
        identity(null);save();
        if (action === 'deleteRoom') {
          cleanupOrphanedMedia(deletedMediaCandidates, false);
        } else if (action === 'resetDemoData') {
          cleanupOrphanedMedia([], true);
        }
      }
      const version=revision+'-'+(user?.uid||'guest');
      database.exec('COMMIT');
      transaction=false;
      res.end(JSON.stringify({version,result,values:url.searchParams.get('version')===version?undefined:snapshot(user)}));
    }catch(e){if(transaction){database.exec('ROLLBACK');revision=-1;}res.statusCode=e.statusCode||400;res.end(JSON.stringify(Object.assign({},e.details||{},{message:e.message})));}
  };
}
