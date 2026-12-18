import { IngredientInput, Unit } from '../models/recipe.models';

/** Texts for units that are written out in a recipe ("1 piece", "2 pieces", "1 tbsp", ...). */
const UNIT_TEXT: Record<Unit, { one: string; many: string } | null> = {
  g: null,
  kg: null,
  ml: null,
  l: null,
  pcs: { one: 'piece', many: 'pieces' },
  tbsp: { one: 'tbsp', many: 'tbsp' },
  tsp: { one: 'tsp', many: 'tsp' },
  pinch: { one: 'pinch', many: 'pinches' },
};

/**
 * Formats an amount with its unit for a recipe: "400g", "30ml", "1 piece", "2 pieces", "1 pinch".
 * @param item The ingredient with amount and unit.
 * @returns The text to show.
 */
export function formatRecipeAmount(item: Pick<IngredientInput, 'amount' | 'unit'>): string {
  const amount = Math.round(item.amount * 100) / 100;
  const written = UNIT_TEXT[item.unit];
  if (!written) return `${amount}${item.unit}`;
  return `${amount} ${amount === 1 ? written.one : written.many}`;
}
