// Code of the n8n node "Parse & verify AI answer" (copy of what is inside the workflow file).
const ctx = $('Build Gemini request').item.json;
const request = ctx.request;
const attempt = ctx.attempt ?? 1;
const UNITS = ['g', 'kg', 'ml', 'l', 'pcs', 'tbsp', 'tsp', 'pinch'];

/**
 * Marks the AI answer as invalid. The first time the AI is asked again with the reason, after that the error stays.
 * @param {string} error What is wrong with the answer.
 * @returns {Object} The item for the next node, with retry = true when there is another try.
 */
function fail(error) {
  const retry = attempt < 2;
  return { json: { ...ctx, ok: false, retry, attempt: retry ? attempt + 1 : attempt, error } };
}
/**
 * Creates the id of a recipe.
 * @returns {string} A random UUID (with a fallback when crypto is not available).
 */
function newId() {
  try {
    return require('crypto').randomUUID();
  } catch (e) {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }
}
/**
 * Writes a text in lower case without special characters, so ingredient names can be compared.
 * @param {string} text The text to clean.
 * @returns {string} The cleaned text.
 */
const normalize = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();

// 1. Read the answer of Gemini.
const response = $input.item.json;
const text = (response.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join('');
if (!text) return fail('The answer was empty' + (response.promptFeedback?.blockReason ? ' (blocked).' : '.'));
let data;
try {
  data = JSON.parse(text);
} catch (e) {
  return fail('The answer was not valid JSON.');
}
const list = data?.recipes;
if (!Array.isArray(list) || list.length !== 3) return fail('There must be exactly 3 recipes.');

// 2. Check every recipe.
const limits = { quick: [1, 25], medium: [15, 55], elaborate: [40, 600] };
const createdAt = new Date().toISOString();
const recipes = [];
for (const [index, raw] of list.entries()) {
  const label = `Recipe ${index + 1}`;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return fail(`${label}: the title is missing.`);
  if (!Array.isArray(raw.ingredients) || !raw.ingredients.length) return fail(`${label}: the ingredients are missing.`);
  if (!Array.isArray(raw.steps) || !raw.steps.length) return fail(`${label}: the steps are missing.`);

  const [minMinutes, maxMinutes] = limits[request.timeCategory];
  if (!(raw.totalMinutes >= minMinutes && raw.totalMinutes <= maxMinutes)) {
    return fail(`${label}: totalMinutes (${raw.totalMinutes}) does not fit the time category ${request.timeCategory}.`);
  }
  for (const item of raw.ingredients) {
    if (!(item.amount > 0) || !UNITS.includes(item.unit) || !String(item.name).trim()) {
      return fail(`${label}: an ingredient has an invalid name, amount or unit.`);
    }
  }
  if (raw.ingredients.filter((item) => item.missing).length > 3) return fail(`${label}: more than 3 extra ingredients.`);

  const usedCount = request.ingredients.filter((mine) =>
    raw.ingredients.some((item) => !item.missing
      && (normalize(item.name).includes(normalize(mine.name)) || normalize(mine.name).includes(normalize(item.name))))).length;
  if (usedCount / request.ingredients.length < 0.7) return fail(`${label}: it uses less than 70% of the given ingredients.`);

  const steps = [...raw.steps].sort((a, b) => a.order - b.order);
  const helpersSeen = new Set();
  for (const [stepIndex, step] of steps.entries()) {
    if (step.order !== stepIndex + 1) return fail(`${label}: the steps are not numbered 1, 2, 3, ...`);
    if (!Number.isInteger(step.helper) || step.helper < 1 || step.helper > request.helpers) {
      return fail(`${label}: step ${step.order} has a helper outside 1 to ${request.helpers}.`);
    }
    if (typeof step.text !== 'string' || !step.text.trim()) return fail(`${label}: step ${step.order} has no text.`);
    if (typeof step.title !== 'string' || !step.title.trim()) return fail(`${label}: step ${step.order} has no title.`);
    helpersSeen.add(step.helper);
  }
  if (helpersSeen.size < request.helpers) return fail(`${label}: every helper needs at least one step.`);

  // 3. Nutrition: the percentages are calculated here, so they always add up to 100.
  const protein = Number(raw.proteinGPerPortion);
  const carbs = Number(raw.carbsGPerPortion);
  const fat = Number(raw.fatGPerPortion);
  const kcalParts = protein * 4 + carbs * 4 + fat * 9;
  if (!(kcalParts > 0) || !(raw.caloriesPerPortion > 0)) return fail(`${label}: the nutrition values are missing.`);
  const proteinPct = Math.round((protein * 4 / kcalParts) * 100);
  const fatPct = Math.round((fat * 9 / kcalParts) * 100);
  const carbsPct = 100 - proteinPct - fatPct;
  /**
   * Calculates the nutrition values for a number of portions.
   * @param {number} factor How many portions (1 for one portion, the portion count for the whole recipe).
   * @returns {Object} Calories, grams and percentages of protein, carbohydrates and fat.
   */
  const values = (factor) => ({
    calories: Math.round(raw.caloriesPerPortion * factor),
    proteinG: Math.round(protein * factor),
    carbsG: Math.round(carbs * factor),
    fatG: Math.round(fat * factor),
    proteinPct, carbsPct, fatPct,
  });

  recipes.push({
    id: newId(),
    title: raw.title.trim(),
    description: String(raw.description ?? '').trim(),
    cuisine: request.cuisine,
    diet: request.diet,
    timeCategory: request.timeCategory,
    totalMinutes: raw.totalMinutes,
    portions: request.portions,
    helpers: request.helpers,
    ingredients: raw.ingredients.map((item) => ({
      name: String(item.name).trim(), amount: item.amount, unit: item.unit, missing: !!item.missing,
    })),
    steps: steps.map((step) => ({
      order: step.order,
      title: step.title.trim(),
      text: step.text.trim(),
      durationMinutes: step.durationMinutes,
      helper: step.helper,
      parallelGroup: step.parallelGroup ?? null,
      isWaiting: !!step.isWaiting,
    })),
    nutrition: { perPortion: values(1), total: values(request.portions) },
    createdAt,
  });
}

const rows = recipes.map((recipe) => ({
  id: recipe.id,
  title: recipe.title,
  cuisine: recipe.cuisine,
  diet: recipe.diet,
  time_category: recipe.timeCategory,
  total_minutes: recipe.totalMinutes,
  likes: 0,
  data: recipe,
  created_at: createdAt,
}));

return { json: { ...ctx, ok: true, retry: false, recipes, rows } };
