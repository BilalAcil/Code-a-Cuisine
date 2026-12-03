// Code of the n8n node "Build quota response" (copy of what is inside the workflow file).
function getIp(headers) {
  const forwarded = headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return headers['x-real-ip'] || 'unknown';
}
function fail(httpStatus, code, message, details) {
  const body = { status: 'error', code, message };
  if (details) body.details = details;
  return { ok: false, httpStatus, body };
}
function utcToday() {
  return new Date().toISOString().slice(0, 10);
}
function nextMidnightUtc() {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

const ctx = $('Config & IP').first().json;
const rows = $input.all().map((item) => item.json).filter((row) => row.ip !== undefined);
const used = rows.reduce((sum, row) => sum + row.count, 0);
const usedByIp = rows.find((row) => row.ip === ctx.ip)?.count ?? 0;
const quota = {
  remainingForIp: Math.max(ctx.config.limitPerIp - usedByIp, 0),
  remainingGlobal: Math.max(ctx.config.limitGlobal - used, 0),
  resetsAt: nextMidnightUtc(),
};
return [{ json: { httpStatus: 200, body: { status: 'ok', quota } } }];
