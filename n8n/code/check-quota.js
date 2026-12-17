// Code of the n8n node "Check quota" (copy of what is inside the workflow file).
/**
 * Finds the IP address of the caller.
 * @param {Object} headers The headers of the request.
 * @returns {string} The first address of x-forwarded-for, else x-real-ip, else "unknown".
 */
function getIp(headers) {
  const forwarded = headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return headers['x-real-ip'] || 'unknown';
}
/**
 * Builds the result for an error that is sent back to Angular.
 * @param {number} httpStatus The HTTP status of the answer.
 * @param {string} code The error code from the API contract, for example "QUOTA_EXCEEDED".
 * @param {string} message The text for the user.
 * @param {Object} [details] Optional details, for example the invalid fields.
 * @returns {Object} The result with ok = false, the status and the answer body.
 */
function fail(httpStatus, code, message, details) {
  const body = { status: 'error', code, message };
  if (details) body.details = details;
  return { ok: false, httpStatus, body };
}
/**
 * Gives the day the quota is counted for.
 * @returns {string} Today in UTC as YYYY-MM-DD.
 */
function utcToday() {
  return new Date().toISOString().slice(0, 10);
}
/**
 * Gives the time the quota starts again.
 * @returns {string} The next midnight in UTC as ISO string.
 */
function nextMidnightUtc() {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

const ctx = $('Config & validate').first().json;
const rows = $input.all().map((item) => item.json).filter((row) => row.ip !== undefined);
const used = rows.reduce((sum, row) => sum + row.count, 0);
const usedByIp = rows.find((row) => row.ip === ctx.ip)?.count ?? 0;
const quota = {
  remainingForIp: Math.max(ctx.config.limitPerIp - usedByIp, 0),
  remainingGlobal: Math.max(ctx.config.limitGlobal - used, 0),
  resetsAt: nextMidnightUtc(),
};
if (quota.remainingForIp <= 0) {
  const error = fail(429, 'IP_QUOTA_EXCEEDED',
    `You have used all ${ctx.config.limitPerIp} recipe generations for today. Try again tomorrow.`);
  error.body.quota = quota;
  return [{ json: error }];
}
if (quota.remainingGlobal <= 0) {
  const error = fail(429, 'GLOBAL_QUOTA_EXCEEDED',
    'The daily limit of the whole app is reached. Please try again tomorrow.');
  error.body.quota = quota;
  return [{ json: error }];
}
return [{ json: { ...ctx, quota } }];
