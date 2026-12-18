import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NewRecipeLink } from '../../components/new-recipe-link/new-recipe-link';
import { DragScroll } from '../../directives/drag-scroll';
import { ScrollHint } from '../../directives/scroll-hint';
import { RecipeListItem } from '../../models/recipe.models';
import { RecipeStore } from '../../services/recipe-store';

/** Number of cards in the "Most liked recipes" row. */
const MAX_MOST_LIKED = 5;

/**
 * The cuisine categories with their emoji, the emoji's hover effect and the picture, in the order they are shown.
 * Where the phone design shows another section of the photo, there is a separate picture for the phone.
 */
const CUISINES: { name: string; emoji: string; image: string; mobileImage?: string; effect: string }[] = [
  { name: 'Italian', emoji: '🤌', image: 'images/cuisine-italian.webp', effect: 'tilt-right' },
  { name: 'German', emoji: '🥨', image: 'images/cuisine-german.webp', effect: 'flip' },
  {
    name: 'Japanese',
    emoji: '🥢',
    image: 'images/cuisine-japanese.webp',
    mobileImage: 'images/cuisine-japanese-mobile.webp',
    effect: 'tilt-left',
  },
  {
    name: 'Gourmet',
    emoji: '✨',
    image: 'images/cuisine-gourmet.webp',
    mobileImage: 'images/cuisine-gourmet-mobile.webp',
    effect: 'shine',
  },
  {
    name: 'Indian',
    emoji: '🍛',
    image: 'images/cuisine-indian.webp',
    mobileImage: 'images/cuisine-indian-mobile.webp',
    effect: 'flip',
  },
  {
    name: 'Fusion',
    emoji: '🍢',
    image: 'images/cuisine-fusion.webp',
    mobileImage: 'images/cuisine-fusion-mobile.webp',
    effect: 'hop',
  },
];

/** Recipe library (cookbook): public recipes with an introduction, the most liked recipes and categories. */
@Component({
  selector: 'app-cookbook',
  imports: [RouterLink, DragScroll, ScrollHint, NewRecipeLink],
  templateUrl: './cookbook.html',
  styleUrls: ['./cookbook.scss', './cookbook.mobile.scss'],
})
export class Cookbook {
  /** The cuisine categories shown below the introduction. */
  protected readonly cuisines = CUISINES;

  private readonly store = inject(RecipeStore);

  /** The most liked recipes, at most 5, loaded from the database. */
  protected readonly mostLiked = signal<RecipeListItem[]>([]);

  /** Whether the most liked recipes are still loading, loaded, or could not be loaded. */
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  constructor() {
    void this.loadMostLiked();
  }

  /** Loads the most liked recipes for the row at the top. */
  private async loadMostLiked(): Promise<void> {
    try {
      this.mostLiked.set(await this.store.getMostLiked(MAX_MOST_LIKED));
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }
}
