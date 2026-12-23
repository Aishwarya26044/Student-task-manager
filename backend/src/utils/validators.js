const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[A-Za-z\s]+$/;

function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

function isValidFullName(name) {
  return typeof name === 'string' && name.trim().length >= 2 && NAME_REGEX.test(name.trim());
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidISODate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  return parsed.getFullYear() === y && parsed.getMonth() + 1 === m && parsed.getDate() === d;
}

function isFutureDate(dateStr) {
  if (!isValidISODate(dateStr)) return false;
  return dateStr > getTodayISO();
}

function isNotPastDate(dateStr) {
  if (!isValidISODate(dateStr)) return false;
  return dateStr >= getTodayISO();
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password, ...safe } = user;
  return safe;
}

module.exports = {
  isValidEmail,
  isValidFullName,
  getTodayISO,
  isValidISODate,
  isFutureDate,
  isNotPastDate,
  sanitizeUser,
};
