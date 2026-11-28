// Returns V2 — shared browser module (classic script)
function csvCell(value) {
  let str = String(value ?? "");
  if (typeof value === "string" && /^[\s]*[=+\-@\t\r\n]/.test(str)) str = "\x27" + str;
  return "\x22" + str.replaceAll("\x22", "\x22\x22") + "\x22";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function displayMetric(value, digits = 1, suffix = "") {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value)) ? `${Number(value).toFixed(digits)}${suffix}` : "—";
}

function displayMoney(value, digits = 0) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value)) ? Number(value).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "—";
}

function safeRating(value) { return Math.max(0, Math.min(5, Number(value) || 0)); }
