// Code of the n8n node "Config & IP" (copy of what is inside the workflow file).
const CONFIG = {
  supabaseUrl: 'https://mhzdookyjnrjwsmwrzgg.supabase.co',
  model: 'gemini-3.1-flash-lite',
  limitPerIp: 3,
  limitGlobal: 12,
  rateLimitMax: 5,
  rateLimitWindowMs: 60000,
};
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

const input = $input.first().json;
return [{ json: { ip: getIp(input.headers ?? {}), today: utcToday(), config: CONFIG } }];
