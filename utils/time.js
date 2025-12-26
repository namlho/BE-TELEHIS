export const TIMEZONE = 'Asia/Ho_Chi_Minh';

export function formatVN(date = new Date(), options = {}) {
  // Returns a localized string in Vietnamese for the given date using VN timezone
  try {
    return new Date(date).toLocaleString('vi-VN', { timeZone: TIMEZONE, ...options });
  } catch (e) {
    return new Date(date).toString();
  }
}

export function nowVN() {
  return new Date();
}

export function toISOStringVN(date = new Date()) {
  // Return an ISO-like string adjusted to VN timezone (YYYY-MM-DDTHH:mm:ss+07:00)
  // We compute VN local time by applying +7 hours to UTC time to avoid platform Intl inconsistencies.
  const dt = new Date(date);
  // convert to milliseconds and add 7 hours
  const vnMs = dt.getTime() + 7 * 60 * 60 * 1000;
  const vn = new Date(vnMs);
  const pad = (n) => String(n).padStart(2, '0');
  const YYYY = vn.getUTCFullYear();
  const MM = pad(vn.getUTCMonth() + 1);
  const DD = pad(vn.getUTCDate());
  const hh = pad(vn.getUTCHours());
  const mm = pad(vn.getUTCMinutes());
  const ss = pad(vn.getUTCSeconds());
  return `${YYYY}-${MM}-${DD}T${hh}:${mm}:${ss}+07:00`;
}
