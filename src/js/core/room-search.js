export function normalizeSearch(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').trim();
}
export function matchesRoomSearch(room, term) {
  return [room.title, room.categoryName, room.shortDesc, room.roomPin].some(value => normalizeSearch(value).includes(term));
}
