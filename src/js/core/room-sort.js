/**
 * AUCTION ENGINE - PUBLIC CATALOG & HOME ROOM SORTING
 * Default priority:
 *   1. LIVE (longest remaining time first)
 *   2. WAITING (newest / stable order)
 *   3. ENDED (most recently ended first)
 */

import { getLotStatus as defaultGetLotStatus } from './utils.js';

const STATUS_PRIORITY = {
  LIVE: 0,
  WAITING: 1,
  ENDED: 2
};

function parseTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const ts = Date.parse(value || '');
  return Number.isFinite(ts) ? ts : 0;
}

function getStatusRank(room, getStatusFn) {
  const st = typeof getStatusFn === 'function' ? getStatusFn(room) : defaultGetLotStatus(room);
  return Object.prototype.hasOwnProperty.call(STATUS_PRIORITY, st) ? STATUS_PRIORITY[st] : 3;
}

function getRemainingMs(room, now) {
  const endMs = parseTimestamp(room?.endTime);
  if (!endMs) return 0;
  return Math.max(0, endMs - now);
}

/**
 * Sorts rooms in default public display order:
 * LIVE (longest remaining time first) -> WAITING -> ENDED.
 */
export function sortRoomsDefault(rooms, { getLotStatus = defaultGetLotStatus, now = Date.now() } = {}) {
  const list = Array.isArray(rooms) ? rooms : [];
  return list
    .map((room, index) => ({ room, index }))
    .sort((a, b) => {
      const rankA = getStatusRank(a.room, getLotStatus);
      const rankB = getStatusRank(b.room, getLotStatus);
      if (rankA !== rankB) return rankA - rankB;

      // Within LIVE: longest remaining time comes first
      if (rankA === 0) {
        const remDiff = getRemainingMs(b.room, now) - getRemainingMs(a.room, now);
        if (remDiff !== 0) return remDiff;
      }

      // Within ENDED: most recently closed comes first
      if (rankA === 2) {
        const endA = parseTimestamp(a.room?.settledAt || a.room?.endTime);
        const endB = parseTimestamp(b.room?.settledAt || b.room?.endTime);
        if (endA !== endB) return endB - endA;
      }

      // Preserve stable order (e.g. newest-first store order)
      return a.index - b.index;
    })
    .map((entry) => entry.room);
}

/**
 * Sorts rooms by ending soonest while still keeping LIVE before WAITING before ENDED:
 * LIVE (shortest remaining time first) -> WAITING -> ENDED.
 */
export function sortRoomsEndingSoonest(rooms, { getLotStatus = defaultGetLotStatus, now = Date.now() } = {}) {
  const list = Array.isArray(rooms) ? rooms : [];
  return list
    .map((room, index) => ({ room, index }))
    .sort((a, b) => {
      const rankA = getStatusRank(a.room, getLotStatus);
      const rankB = getStatusRank(b.room, getLotStatus);
      if (rankA !== rankB) return rankA - rankB;

      if (rankA === 0) {
        const remDiff = getRemainingMs(a.room, now) - getRemainingMs(b.room, now);
        if (remDiff !== 0) return remDiff;
      }

      if (rankA === 2) {
        const endA = parseTimestamp(a.room?.settledAt || a.room?.endTime);
        const endB = parseTimestamp(b.room?.settledAt || b.room?.endTime);
        if (endA !== endB) return endB - endA;
      }

      return a.index - b.index;
    })
    .map((entry) => entry.room);
}
