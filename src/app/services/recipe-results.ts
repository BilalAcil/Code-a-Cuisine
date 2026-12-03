import { Injectable, signal } from '@angular/core';
import { QuotaInfo, Recipe } from '../models/recipe.models';

/** Holds the recipes of the last generation, so the results and detail pages can show them. */
@Injectable({ providedIn: 'root' })
export class RecipeResults {
  /** The 3 recipes of the last generation, empty before the first one. */
  readonly recipes = signal<Recipe[]>([]);

  /** Remaining quota after the last generation. */
  readonly quota = signal<QuotaInfo | null>(null);

  /**
   * Stores the result of a generation.
   * @param recipes The 3 new recipes.
   * @param quota The quota left afterwards.
   */
  set(recipes: Recipe[], quota: QuotaInfo): void {
    this.recipes.set(recipes);
    this.quota.set(quota);
  }

  /** Forgets the recipes (used when the user starts over). */
  clear(): void {
    this.recipes.set([]);
    this.quota.set(null);
  }

  /**
   * Finds one of the current recipes.
   * @param id The id of the recipe.
   */
  find(id: string): Recipe | undefined {
    return this.recipes().find((recipe) => recipe.id === id);
  }
}
