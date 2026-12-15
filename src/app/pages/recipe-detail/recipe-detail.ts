import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NewRecipeLink } from '../../components/new-recipe-link/new-recipe-link';
import { AutoHideScrollbar } from '../../directives/auto-hide-scrollbar';
import { FitTitle } from '../../directives/fit-title';
import { DIET_OPTIONS, TIME_OPTIONS } from '../../data/preference-options';
import { Recipe, RecipeStep } from '../../models/recipe.models';
import { RecipeResults } from '../../services/recipe-results';
import { RecipeStore } from '../../services/recipe-store';
import { formatRecipeAmount } from '../../utils/format';

/** A chef label: name, icon (with its width in px) and background color. */
interface Chef {
  name: string;
  icon: string;
  iconWidth: number;
  color: string;
}

/** All chef labels. A recipe for two persons uses the first two, and so on. */
const CHEFS: Chef[] = [
  { name: 'Chef 1', icon: 'images/icon-chef-hat.png', iconWidth: 27.5, color: '#d7dfd7' },
  { name: 'Chef 2', icon: 'images/icon-chef-cutlery.png', iconWidth: 25, color: '#ffd9b3' },
  { name: 'Chef 3', icon: 'images/icon-chef-apron.png', iconWidth: 22, color: '#cfd7004d' },
  { name: 'Chef 4', icon: 'images/icon-chef-hat-2.png', iconWidth: 15, color: '#00800066' },
];

/**
 * Detail page of one recipe. The recipe comes from the last generation (results page) or, for
 * recipes of the cookbook, from the database. The back link leads to the page the user came from:
 * the recipe results (default for recipes just generated) or the cookbook.
 */
@Component({
  selector: 'app-recipe-detail',
  imports: [RouterLink, AutoHideScrollbar, FitTitle, NewRecipeLink],
  templateUrl: './recipe-detail.html',
  styleUrls: ['./recipe-detail.scss', './recipe-detail.mobile.scss'],
})
export class RecipeDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly results = inject(RecipeResults);
  private readonly store = inject(RecipeStore);

  /** The recipe that is shown, or null while it is loading or when it does not exist. */
  protected readonly recipe = signal<Recipe | null>(null);

  /** What the page shows instead of the recipe: loading, missing (unknown id) or error (database not reachable). */
  protected readonly status = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');

  /** Number of hearts of the recipe. */
  protected readonly likes = signal(0);

  /** Whether the ingredient lists are open. Only the phone has the button that closes them. */
  protected readonly ingredientsOpen = signal(true);

  /** Whether the cooking steps are open. Only the phone has the button that closes them. */
  protected readonly directionsOpen = signal(true);

  /** Whether this browser hearted the recipe. */
  protected readonly liked = signal(false);

  /** True while a heart is being saved, so a double click does not count twice. */
  private saving = false;

  /** Where the user came from, taken from the query parameter `from` ("results" or "cookbook"). */
  private readonly origin = this.route.snapshot.queryParamMap.get('from');

  /** Target and text of the back link. */
  protected readonly back = computed(() =>
    this.origin === 'cookbook'
      ? { link: '/cookbook', label: 'Cookbook' }
      : { link: '/results', label: 'Recipe results' },
  );

  /** Diet and time of the recipe as tags. "No preferences" is not shown. */
  protected readonly tags = computed(() => {
    const recipe = this.recipe();
    if (!recipe) return [];
    const time = TIME_OPTIONS.find((option) => option.value === recipe.timeCategory)?.label;
    const diet = recipe.diet === 'none' ? undefined : DIET_OPTIONS.find((option) => option.value === recipe.diet)?.label;
    return [diet, time].filter((label): label is string => !!label);
  });

  /** Nutrition values per portion. */
  protected readonly nutrition = computed(() => {
    const values = this.recipe()?.nutrition.perPortion;
    if (!values) return [];
    return [
      { name: 'Energy', amount: `${values.calories} kcal` },
      { name: 'Protein', amount: `${values.proteinG}g` },
      { name: 'Fat', amount: `${values.fatG}g` },
      { name: 'Carbs', amount: `${values.carbsG}g` },
    ];
  });

  /** Ingredients the user had. */
  protected readonly yourIngredients = computed(() => this.ingredientLines(false));

  /** Extra ingredients the user has to add. */
  protected readonly extraIngredients = computed(() => this.ingredientLines(true));

  /** The chefs who cook this recipe: one label per helper. */
  protected readonly chefs = computed(() => CHEFS.slice(0, this.recipe()?.helpers ?? 1));

  /** The steps in rows of two (step 1 and 2, step 3 and 4, and so on). */
  protected readonly stepRows = computed(() => {
    const steps = this.recipe()?.steps ?? [];
    return Array.from({ length: Math.ceil(steps.length / 2) }, (_, row) => steps.slice(row * 2, row * 2 + 2));
  });

  constructor() {
    void this.load(this.route.snapshot.paramMap.get('id') ?? '');
  }

  /** Opens or closes the ingredient lists (phone). */
  protected toggleIngredients(): void {
    this.ingredientsOpen.update((open) => !open);
  }

  /** Opens or closes the cooking steps (phone). */
  protected toggleDirections(): void {
    this.directionsOpen.update((open) => !open);
  }

  /** Returns the chef label of the chef who does the given step. */
  protected chefOf(step: RecipeStep): Chef {
    return CHEFS[Math.min(Math.max(step.helper, 1), CHEFS.length) - 1];
  }

  /**
   * The title of a step. Older recipes have no title, so the first words of the text are used instead.
   * @param step The step.
   */
  protected titleOf(step: RecipeStep): string {
    if (step.title?.trim()) return step.title.trim();
    return step.text.split(/\s+/).slice(0, 3).join(' ').replace(/[.,;:]+$/, '');
  }

  /** Gives the recipe a heart or takes it back (and saves it in the database). */
  protected async toggleLike(): Promise<void> {
    const recipe = this.recipe();
    if (!recipe || this.saving) return;
    this.saving = true;
    const liked = !this.liked();
    this.liked.set(liked);
    this.likes.update((count) => Math.max(count + (liked ? 1 : -1), 0));
    this.store.rememberLiked(recipe.id, liked);
    try {
      this.likes.set(await this.store.changeLikes(recipe.id, liked ? 1 : -1));
    } catch {
      // Saving failed: go back to the state before the click.
      this.liked.set(!liked);
      this.likes.update((count) => Math.max(count + (liked ? -1 : 1), 0));
      this.store.rememberLiked(recipe.id, !liked);
    } finally {
      this.saving = false;
    }
  }

  /** Loads the recipe: first from the last generation, otherwise from the database. */
  private async load(id: string): Promise<void> {
    const current = this.results.find(id);
    if (current) {
      this.recipe.set(current);
      this.status.set('ready');
    }
    try {
      const stored = await this.store.getRecipe(id);
      if (stored) {
        this.recipe.set(stored.recipe);
        this.likes.set(stored.likes);
        this.liked.set(this.store.isLiked(id));
        this.status.set('ready');
      } else if (!current) {
        this.status.set('missing');
      }
    } catch {
      if (!current) this.status.set('error');
    }
  }

  /** The ingredient lines (amount and name) of the recipe, for the extra ingredients or the others. */
  private ingredientLines(missing: boolean): { amount: string; name: string }[] {
    return (this.recipe()?.ingredients ?? [])
      .filter((item) => item.missing === missing)
      .map((item) => ({ amount: formatRecipeAmount(item), name: item.name }));
  }
}
