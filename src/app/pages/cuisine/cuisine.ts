import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

/**
 * Header picture of a cuisine. All sizes are in px for a banner that is 1142px wide: the height of the
 * whole picture and where the colored band lies in it (the decorations stick out above and below it,
 * so the pictures have different heights).
 */
interface Header {
  image: string;
  height: number;
  bandTop: number;
  bandBottom: number;
}

/** Header pictures of the cuisines. */
const HEADERS: Record<string, Header> = {
  italian: { image: 'images/header-cuisine-italian.webp', height: 143.5, bandTop: 32.5, bandBottom: 110.5 },
  german: { image: 'images/header-cuisine-german.webp', height: 150.9, bandTop: 30.5, bandBottom: 109.2 },
  japanese: { image: 'images/header-cuisine-japanese.webp', height: 155.9, bandTop: 33.5, bandBottom: 112.2 },
  gourmet: { image: 'images/header-cuisine-gourmet.webp', height: 164.9, bandTop: 55.5, bandBottom: 134.1 },
  indian: { image: 'images/header-cuisine-indian.webp', height: 131.9, bandTop: 23.7, bandBottom: 101.9 },
  fusion: { image: 'images/header-cuisine-fusion.webp', height: 131.9, bandTop: 21.5, bandBottom: 100.2 },
};

/** Page with the recipes of one cuisine (for example "Italian cuisine"), opened from the cookbook. */
@Component({
  selector: 'app-cuisine',
  imports: [RouterLink],
  templateUrl: './cuisine.html',
  styleUrl: './cuisine.scss',
})
export class Cuisine {
  /** The cuisine from the route, for example "italian". */
  private readonly slug = inject(ActivatedRoute).snapshot.paramMap.get('cuisine') ?? '';

  /** Heading of the page, for example "Italian cuisine". */
  protected readonly title = `${this.slug.charAt(0).toUpperCase()}${this.slug.slice(1)} cuisine`;

  /** The header picture of this cuisine, if there is one. */
  private readonly header = HEADERS[this.slug];

  /** CSS value of the header picture, or "none" when the cuisine has no picture. */
  protected readonly headerImage = this.header ? `url('${this.header.image}')` : 'none';

  /** The sizes of the header picture as CSS variables, so the colored band is at the same place for every cuisine. */
  protected readonly headerSizes = this.header
    ? {
        '--header-height': `${this.header.height}px`,
        '--band-top': `${this.header.bandTop}px`,
        '--band-bottom': `${this.header.bandBottom}px`,
      }
    : {};

  /** The recipes on the open page. Sample data for now; they will come from Supabase. */
  protected readonly recipes = Array.from({ length: 15 }, (_, index) => {
    const sample = [
      { title: 'Pasta with spinach and cherry tomatoes', minutes: 20, tags: ['Vegetarian', 'Quick'], likes: 66 },
      { title: 'Creamy garlic shrimp pasta', minutes: 22, tags: ['Quick'], likes: 32 },
      { title: 'Funghi salami pizza', minutes: 16, tags: ['Quick'], likes: 42 },
    ][index % 3];
    return { id: index + 1, number: index + 1, ...sample };
  });

  /** Number of pages. Sample data for now. */
  protected readonly totalPages = 8;

  /** The page that is open. */
  protected readonly currentPage = signal(1);

  /**
   * Page numbers shown below the list: always five entries, with "..." for the pages in between,
   * for example 1 2 3 ... 8 at the start and 1 ... 5 ... 8 in the middle.
   */
  protected readonly pages = computed<(number | '...')[]>(() => {
    const current = this.currentPage();
    const total = this.totalPages;
    if (current <= 3) return [1, 2, 3, '...', total];
    if (current >= total - 2) return [1, '...', total - 2, total - 1, total];
    return [1, '...', current, '...', total];
  });

  /** Opens the given page. */
  protected goTo(page: number): void {
    this.currentPage.set(Math.min(this.totalPages, Math.max(1, page)));
  }
}
