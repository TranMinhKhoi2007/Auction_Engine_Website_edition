/**
 * AUCTION ENGINE - CENTRALIZED MASTER STATE FACADE
 * Single entry point preserving window globals and server-client / test compatibility.
 */

import { connectAuctionServer } from '../services/server-client.js';
import { showToast } from './utils.js';
import { createCoreStore } from './store.js';

const sharedBrowser = typeof document !== 'undefined' && typeof XMLHttpRequest !== 'undefined' && !!window.location;
const memory = new Map();
const localStorage = sharedBrowser ? {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: key => memory.delete(key)
} : globalThis.localStorage;

const { coreInstance, STORAGE_KEYS, getLotStatus } = createCoreStore({ localStorage, sharedBrowser });

if (sharedBrowser) {
  coreInstance.sharedMemory = memory;
  connectAuctionServer(coreInstance);
}

if (typeof window !== 'undefined') {
  window.getLotStatus = getLotStatus;
  window.STORAGE_KEYS = STORAGE_KEYS;
  window.AureliaApp = coreInstance;
  window.AuctionStore = coreInstance;
  window.AuctionApp = coreInstance;
  window.dbService = coreInstance;
  window.stateManager = {
    getItems: function () { return coreInstance.getRooms(); },
    getItem: function (id) { return coreInstance.getRoom(id); }
  };
  window.showToast = showToast;
  window.resetAuctionStorage = function (preserveSession) {
    return coreInstance.resetDemoStorage(preserveSession !== false);
  };
}

console.log('[AureliaApp] Core state manager initialized successfully.');

export { coreInstance as AureliaApp, coreInstance as AuctionStore, coreInstance as AuctionApp, coreInstance };
export default coreInstance;
