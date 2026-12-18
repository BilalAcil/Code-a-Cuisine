// Code of the n8n node "Config & validate" (copy of what is inside the workflow file).
const CONFIG = {
  supabaseUrl: 'https://mhzdookyjnrjwsmwrzgg.supabase.co',
  model: 'gemini-3.1-flash-lite',
  limitPerIp: 3,
  limitGlobal: 12,
  rateLimitMax: 5,
  rateLimitWindowMs: 60000,
};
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

const input = $input.first().json;
const body = input.body ?? {};
const ip = getIp(input.headers ?? {});

// Rate limit: at most N requests per IP in a short time (protects the AI budget).
const store = $getWorkflowStaticData('global');
const now = Date.now();
store.rate = store.rate || {};
for (const key of Object.keys(store.rate)) {
  store.rate[key] = store.rate[key].filter((t) => now - t < CONFIG.rateLimitWindowMs);
  if (!store.rate[key].length) delete store.rate[key];
}
const recent = store.rate[ip] || [];
if (recent.length >= CONFIG.rateLimitMax) {
  return [{ json: fail(429, 'RATE_LIMITED', 'Too many requests. Please wait a minute and try again.') }];
}
store.rate[ip] = [...recent, now];

// Validation (the same rules as in the frontend, see docs/api-contract.md).
const UNITS = ['g', 'kg', 'ml', 'l', 'pcs', 'tbsp', 'tsp', 'pinch'];
const TIMES = ['quick', 'medium', 'elaborate'];
const CUISINES = ['german', 'italian', 'japanese', 'indian', 'gourmet', 'fusion'];
const DIETS = ['none', 'vegetarian', 'vegan', 'keto'];
const NAME_PATTERN = /^[\p{L}\p{N} \-'.,()&%/]+$/u;
const errors = [];

const ingredients = Array.isArray(body.ingredients) ? body.ingredients : null;
if (!ingredients || ingredients.length < 1 || ingredients.length > 30) {
  errors.push('ingredients: 1 to 30 items are required');
} else {
  ingredients.forEach((item, index) => {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (name.length < 1 || name.length > 60 || !NAME_PATTERN.test(name)) {
      errors.push(`ingredients[${index}].name: 1 to 60 letters, numbers or simple punctuation`);
    }
    if (typeof item?.amount !== 'number' || !(item.amount > 0) || item.amount > 100000) {
      errors.push(`ingredients[${index}].amount: a number above 0 and up to 100000`);
    }
    if (!UNITS.includes(item?.unit)) {
      errors.push(`ingredients[${index}].unit: one of ${UNITS.join(', ')}`);
    }
  });
}
const portions = body.portions ?? 2;
if (!Number.isInteger(portions) || portions < 1 || portions > 12) errors.push('portions: a whole number from 1 to 12');
const helpers = body.helpers ?? 1;
if (!Number.isInteger(helpers) || helpers < 1 || helpers > 3) errors.push('helpers: a whole number from 1 to 3');
const diet = body.diet ?? 'none';
if (!DIETS.includes(diet)) errors.push(`diet: one of ${DIETS.join(', ')}`);
if (!TIMES.includes(body.timeCategory)) errors.push(`timeCategory: one of ${TIMES.join(', ')}`);
if (!CUISINES.includes(body.cuisine)) errors.push(`cuisine: one of ${CUISINES.join(', ')}`);

if (errors.length) {
  return [{ json: fail(400, 'VALIDATION_ERROR', 'The request is not valid.', errors) }];
}

return [{
  json: {
    ok: true,
    ip,
    today: utcToday(),
    config: CONFIG,
    request: {
      ingredients: ingredients.map((item) => ({ name: item.name.trim(), amount: item.amount, unit: item.unit })),
      portions,
      timeCategory: body.timeCategory,
      cuisine: body.cuisine,
      diet,
      helpers,
    },
  },
}];
