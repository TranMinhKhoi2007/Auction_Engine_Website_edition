const catalogFiles = new Set([
  'amg-black-series',
  'aquanaut-5167a',
  'daytona-6239',
  'daytona-platinum',
  'f8-tributo',
  'ferrari-250-gto',
  'gt3rs-weissach',
  'leica-m6-titanium',
  'macallan-genesis',
  'ming-blue-vase',
  'nautilus-5711r',
  'rolls-royce-phantom-viii',
  'royal-oak-gold',
]);

const legacyRemoteImages = {
  'https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=1200&q=85': '/assets/images/gt3rs-weissach.webp',
  'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1200&q=85': '/assets/images/f8-tributo.webp',
  'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=1200&q=85': '/assets/images/royal-oak-gold.webp',
  'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=85': '/assets/images/amg-black-series.webp',
  'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=85': '/assets/images/ming-blue-vase.webp',
  'https://cdn.rmsothebys.com/6/7/8/6/a/a/6786aaa897f32edd7a0eebe994e3fb8a7f7bb72c.webp': '/assets/images/ferrari-250-gto.webp',
  'https://images.unsplash.com/photo-1587836374828-4dbafa94cf0e?auto=format&fit=crop&w=1200&q=85': '/assets/images/daytona-6239.webp',
  'https://xehay.vn/uploads/images/2025/7/04/Xehay_phantom%208_290725_5.jpg': '/assets/images/rolls-royce-phantom-viii.webp',
  'https://images.unsplash.com/photo-1527281400683-1aae777175f8?auto=format&fit=crop&w=1200&q=85': '/assets/images/macallan-genesis.webp',
  'https://images.unsplash.com/photo-1547996160-81dfa63595aa?auto=format&fit=crop&w=1200&q=85': '/assets/images/daytona-platinum.webp',
  'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85': '/assets/images/leica-m6-titanium.webp',
  'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?auto=format&fit=crop&w=1000&q=85': '/assets/images/aquanaut-5167a.webp',
};

export function catalogPhoto(url) {
  if (!url || typeof url !== 'string') return url;
  if (legacyRemoteImages[url]) return legacyRemoteImages[url];
  const match = /^\/?assets\/images\/([\w-]+)\.jpg$/.exec(url);
  return match && catalogFiles.has(match[1]) ? '/assets/images/' + match[1] + '.webp' : url;
}
