/**
 * AUCTION ENGINE - BRAND MONOGRAM LOGO
 * Geometric "A" monogram inside a fine chamfered octagon with a gold gavel-strike crossbar.
 */

export function createBrandLogoSvg(idPrefix = 'ae') {
  const safeId = String(idPrefix).replace(/[^a-zA-Z0-9_-]/g, '') || 'ae';
  return `<svg class="ae-brand-emblem" width="38" height="38" viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width: 38px; height: 38px; min-width: 38px; min-height: 38px; flex-shrink: 0; filter: drop-shadow(0 2px 8px rgba(245, 158, 11, 0.24));">
  <defs>
    <linearGradient id="${safeId}Bg" x1="2" y1="2" x2="36" y2="36" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1B2130"/>
      <stop offset="55%" stop-color="#0F131C"/>
      <stop offset="100%" stop-color="#080A0F"/>
    </linearGradient>
    <linearGradient id="${safeId}Gold" x1="8" y1="4" x2="30" y2="34" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="45%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="${safeId}Mono" x1="19" y1="8" x2="19" y2="29" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#CBD5E1"/>
    </linearGradient>
  </defs>
  <path d="M12 2.2H26L35.8 12V26L26 35.8H12L2.2 26V12Z"
        fill="url(#${safeId}Bg)"
        stroke="url(#${safeId}Gold)"
        stroke-width="1.35"
        stroke-linejoin="miter"/>
  <path d="M19 8.4L27.8 28.4H24.3L19 15.8L13.7 28.4H10.2Z"
        fill="url(#${safeId}Mono)"
        stroke="none"/>
  <path d="M13.28 21.4H24.72L25.86 24H12.14Z"
        fill="url(#${safeId}Gold)"
        stroke="none"/>
</svg>`;
}
