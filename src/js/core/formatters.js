/**
 * AUCTION ENGINE - FORMATTERS
 * Currency, date/time, and number formatters for Swiss luxury auction presentation.
 */

export function formatCurrency(val) {
  if (typeof val !== 'number' || isNaN(val)) val = 0;
  return new Intl.NumberFormat('vi-VN').format(val) + ' ₫';
}

export function formatUSD(val) {
  if (typeof val !== 'number' || isNaN(val)) val = 0;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);
}

export function formatCountdown(remainingSeconds) {
  if (remainingSeconds <= 0) return '00:00:00';
  const hrs = Math.floor(remainingSeconds / 3600);
  const mins = Math.floor((remainingSeconds % 3600) / 60);
  const secs = Math.floor(remainingSeconds % 60);
  
  if (hrs > 24) {
    const days = Math.floor(hrs / 24);
    const leftHrs = hrs % 24;
    return `${days}d ${leftHrs.toString().padStart(2, '0')}h`;
  }
  return [hrs, mins, secs].map(v => v.toString().padStart(2, '0')).join(':');
}

export function formatDate(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

if (typeof window !== 'undefined') {
  window.formatCurrency = formatCurrency;
  window.formatUSD = formatUSD;
  window.formatCountdown = formatCountdown;
  window.formatDate = formatDate;
}
