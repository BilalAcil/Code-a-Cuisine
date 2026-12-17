import { HttpClient, HttpHeaders, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Cuisine, Diet, Recipe, RecipeListItem, StoredRecipe, TimeCategory } from '../models/recipe.models';

/** Key under which the ids of the hearted recipes are remembered in this browser. */
const LIKED_KEY = 'code-a-cuisine-liked';

/** A row of the `recipes` table, as the database sends it. */
interface RecipeRow {
  id: string;
  title: string;
  cuisine: Cuisine;
  diet: Diet;
  time_category: TimeCategory;
  total_minutes: number;
  likes: number;
}

/** The page of a recipe list and the number of all recipes behind it. */
export interface RecipePage {
  items: RecipeListItem[];
  total: number;
}

/** Reads recipes from Supabase (public library) and gives or takes back hearts. Never writes anything else. */
@Injectable({ providedIn: 'root' })
export class RecipeStore {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = `${environment.supabaseUrl}/rest/v1`;

  private readonly headers = new HttpHeaders({
    apikey: environment.supabaseKey,
    Authorization: `Bearer ${environment.supabaseKey}`,
  });

  /**
   * Loads one recipe with its number of hearts.
   * @param id The id of the recipe.
   * @returns The recipe, or null when there is no recipe with this id.
   */
  async getRecipe(id: string): Promise<StoredRecipe | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const params = new HttpParams().set('id', `eq.${id}`).set('select', 'data,likes');
    const rows = await firstValueFrom(
      this.http.get<{ data: Recipe; likes: number }[]>(`${this.baseUrl}/recipes`, { headers: this.headers, params }),
    );
    return rows.length ? { recipe: rows[0].data, likes: rows[0].likes } : null;
  }

  /**
   * Loads the recipes with the most hearts.
   * @param limit How many recipes to load.
   */
  async getMostLiked(limit: number): Promise<RecipeListItem[]> {
    const params = this.listParams().set('order', 'likes.desc,created_at.desc').set('limit', limit);
    const rows = await firstValueFrom(
      this.http.get<RecipeRow[]>(`${this.baseUrl}/recipes`, { headers: this.headers, params }),
    );
    return rows.map(toListItem);
  }

  /**
   * Loads one page of the recipes of a cuisine, the most hearted first.
   * @param cuisine The cuisine.
   * @param page The page, starting at 1.
   * @param pageSize How many recipes per page.
   * @returns The recipes of the page and the number of all recipes of the cuisine.
   */
  async getByCuisine(cuisine: Cuisine, page: number, pageSize: number): Promise<RecipePage> {
    const params = this.listParams()
      .set('cuisine', `eq.${cuisine}`)
      .set('order', 'likes.desc,created_at.desc')
      .set('limit', pageSize)
      .set('offset', (page - 1) * pageSize);
    const response = await firstValueFrom(
      this.http.get<RecipeRow[]>(`${this.baseUrl}/recipes`, {
        headers: this.headers.set('Prefer', 'count=exact'),
        params,
        observe: 'response',
      }),
    );
    return { items: (response.body ?? []).map(toListItem), total: totalFrom(response) };
  }

  /**
   * Gives a recipe one heart or takes one back.
   * @param id The id of the recipe.
   * @param delta 1 to add a heart, -1 to take it back.
   * @returns The new number of hearts.
   */
  async changeLikes(id: string, delta: 1 | -1): Promise<number> {
    return firstValueFrom(
      this.http.post<number>(`${this.baseUrl}/rpc/change_likes`, { recipe_id: id, delta }, { headers: this.headers }),
    );
  }

  /**
   * Tells whether this browser has already hearted the recipe.
   * @param id The id of the recipe.
   */
  isLiked(id: string): boolean {
    return this.readLiked().includes(id);
  }

  /**
   * Remembers in this browser that a recipe was hearted or not.
   * @param id The id of the recipe.
   * @param liked True when the recipe is hearted.
   */
  rememberLiked(id: string, liked: boolean): void {
    const ids = this.readLiked().filter((existing) => existing !== id);
    if (liked) ids.push(id);
    try {
      localStorage.setItem(LIKED_KEY, JSON.stringify(ids));
    } catch {
      // The browser blocks storage (private window): the heart then only lasts until the page is reloaded.
    }
  }

  /**
   * Reads the ids of the recipes this browser has liked from the local storage.
   * @returns The ids, or an empty list when nothing is stored or the storage cannot be read.
   */
  private readLiked(): string[] {
    try {
      const stored = JSON.parse(localStorage.getItem(LIKED_KEY) ?? '[]');
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  }

  /** The columns a list needs (not the whole recipe). */
  private listParams(): HttpParams {
    return new HttpParams().set('select', 'id,title,cuisine,diet,time_category,total_minutes,likes');
  }
}

/** Turns a database row into a list item. */
function toListItem(row: RecipeRow): RecipeListItem {
  return {
    id: row.id,
    title: row.title,
    cuisine: row.cuisine,
    diet: row.diet,
    timeCategory: row.time_category,
    totalMinutes: row.total_minutes,
    likes: row.likes,
  };
}

/** Reads the total number of rows from the `content-range` header ("0-14/42"). */
function totalFrom(response: HttpResponse<unknown>): number {
  const range = response.headers.get('content-range') ?? '';
  const total = Number(range.split('/')[1]);
  return Number.isFinite(total) ? total : 0;
}
