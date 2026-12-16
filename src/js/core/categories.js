/**
 * AUCTION ENGINE - CANONICAL CATEGORY TAXONOMY & SENTENCE-CASE FORMATTER
 * Single source of truth across Seller Studio, Home, Catalog Filters, Lot Cards, and Store.
 */

export const CANONICAL_CATEGORY_NAMES = {
  watches: 'Đồng hồ cao cấp & cổ điển',
  hypercars: 'Siêu xe & xe cổ điển',
  tech: 'Thiết bị công nghệ',
  art: 'Tranh nghệ thuật',
  antiques: 'Đồ cổ & cổ vật'
};

const LEGACY_SLUG_ALIASES = {
  memorabilia: 'antiques'
};

/**
 * Normalizes legacy/alias category slugs to canonical filter slugs.
 * @param {string} slug
 * @returns {string}
 */
export function normalizeCategorySlug(slug) {
  const key = String(slug || '').trim().toLowerCase();
  return LEGACY_SLUG_ALIASES[key] || key;
}

/**
 * Converts a category label into Vietnamese sentence case (only first letter capitalized).
 * Example: "THIẾT BỊ CÔNG NGHỆ" -> "Thiết bị công nghệ", "Siêu Xe" -> "Siêu xe".
 * @param {string} rawLabel
 * @returns {string}
 */
export function formatCategorySentenceCase(rawLabel) {
  const cleaned = String(rawLabel || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const lower = cleaned.toLocaleLowerCase('vi');
  return lower.charAt(0).toLocaleUpperCase('vi') + lower.slice(1);
}

/**
 * Resolves the canonical sentence-case display name for a room's category.
 * Canonical slugs always map to the unified platform names; custom admin categories
 * preserve their registered name formatted in sentence case.
 * @param {string} rawSlug
 * @param {string} [rawName]
 * @param {Array<Object>} [categories]
 * @returns {string}
 */
export function resolveCategoryDisplayName(rawSlug, rawName = '', categories = []) {
  const slug = normalizeCategorySlug(rawSlug);
  if (CANONICAL_CATEGORY_NAMES[slug]) {
    return CANONICAL_CATEGORY_NAMES[slug];
  }
  if (Array.isArray(categories) && slug) {
    const matched = categories.find((c) => normalizeCategorySlug(c?.slug) === slug);
    if (matched?.name) return formatCategorySentenceCase(matched.name);
  }
  if (rawName) {
    return formatCategorySentenceCase(rawName);
  }
  return 'Tài sản cao cấp';
}
