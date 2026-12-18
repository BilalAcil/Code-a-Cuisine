import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CUISINE_OPTIONS, DIET_OPTIONS, TIME_OPTIONS } from '../../data/preference-options';
import { Cuisine as CuisineKey, RecipeListItem } from '../../models/recipe.models';
import { RecipeStore } from '../../services/recipe-store';

/** Sizes of a header picture in px: the height of the whole picture and where the colored band lies in it. */
interface HeaderSizes {
  height: number;
  bandTop: number;
  bandBottom: number;
}

/**
 * Header picture of a cuisine, with the picture for the phone. The decorations stick out above and
 * below the colored band, so the pictures have different heights. The sizes are in px for a banner that
 * is 1142px wide (desktop), and 340px wide on the phone (mobile).
 */
interface Header extends HeaderSizes {
  image: string;
  mobileImage: string;
  mobile: HeaderSizes;
}

/** Header pictures of the cuisines. */
const HEADERS: Record<string, Header> = {
  italian: {
    image: 'images/header-cuisine-italian.webp',
    height: 143.5,
    bandTop: 32.5,
    bandBottom: 110.5,
    mobileImage: 'images/header-cuisine-italian-mobile.webp',
    mobile: { height: 94, bandTop: 18.75, bandBottom: 73.25 },
  },
  german: {
    image: 'images/header-cuisine-german.webp',
    height: 150.9,
    bandTop: 30.5,
    bandBottom: 109.2,
    mobileImage: 'images/header-cuisine-german-mobile.webp',
    mobile: { height: 91, bandTop: 18.75, bandBottom: 72.25 },
  },
  japanese: {
    image: 'images/header-cuisine-japanese.webp',
    height: 155.9,
    bandTop: 33.5,
    bandBottom: 112.2,
    mobileImage: 'images/header-cuisine-japanese-mobile.webp',
    mobile: { height: 90, bandTop: 18.5, bandBottom: 71.5 },
  },
  gourmet: {
    image: 'images/header-cuisine-gourmet.webp',
    height: 164.9,
    bandTop: 55.5,
    bandBottom: 134.1,
    mobileImage: 'images/header-cuisine-gourmet-mobile.webp',
    mobile: { height: 90, bandTop: 18.5, bandBottom: 71.5 },
  },
  indian: {
    image: 'images/header-cuisine-indian.webp',
    height: 131.9,
    bandTop: 23.7,
    bandBottom: 101.9,
    mobileImage: 'images/header-cuisine-indian-mobile.webp',
    mobile: { height: 91, bandTop: 18, bandBottom: 71.75 },
  },
  fusion: {
    image: 'images/header-cuisine-fusion.webp',
    height: 131.9,
    bandTop: 21.5,
    bandBottom: 100.2,
    mobileImage: 'images/header-cuisine-fusion-mobile.webp',
    mobile: { height: 91, bandTop: 18.75, bandBottom: 72.25 },
  },
};

/** Number of recipes on one page of the list. */
const PAGE_SIZE = 15;

/** Page with the recipes of one cuisine (for example "Italian cuisine"), opened from the cookbook. */
@Component({
  selector: 'app-cuisine',
  imports: [RouterLink],
  templateUrl: './cuisine.html',
  styleUrls: ['./cuisine.scss', './cuisine.mobile.scss'],
})
export class Cuisine {
  /** The cuisine from the route, for example "italian". */
  private readonly slug = inject(ActivatedRoute).snapshot.paramMap.get('cuisine') ?? '';

  /** Heading of the page, for example "Italian cuisine". */
  protected readonly title = `${this.slug.charAt(0).toUpperCase()}${this.slug.slice(1)} cuisine`;

  /** The cuisine of the page, or undefined when the address names a cuisine that does not exist. */
  private readonly cuisineKey: CuisineKey | undefined = CUISINE_OPTIONS.find((option) => option.value === this.slug)?.value;

  /** The header picture of this cuisine (only looked up with a known cuisine, never with the raw address). */
  private readonly header = this.cuisineKey ? HEADERS[this.cuisineKey] : undefined;

  /**
   * The header pictures and their sizes as CSS variables, so the colored band is at the same place for every
   * cuisine. The variables ending with "-m" are for the phone (see cuisine.mobile.scss); they are numbers without a unit (px at a banner width of 340px), so the banner can grow in proportion.
   */
  protected readonly headerStyle = this.header
    ? {
        '--header-image': `url('${this.header.image}')`,
        '--header-height': `${this.header.height}px`,
        '--band-top': `${this.header.bandTop}px`,
        '--band-bottom': `${this.header.bandBottom}px`,
        '--header-image-m': `url('${this.header.mobileImage}')`,
        '--header-height-m': `${this.header.mobile.height}`,
        '--band-top-m': `${this.header.mobile.bandTop}`,
        '--band-bottom-m': `${this.header.mobile.bandBottom}`,
      }
    : {};

  private readonly store = inject(RecipeStore);
  private readonly router = inject(Router);

  /** Counts the requests for a page. Only the newest one may fill the list, so a slow old answer cannot overwrite it. */
  private loadCount = 0;

  /** The recipes of the open page, as the database sent them. */
  private readonly items = signal<RecipeListItem[]>([]);

  /** Number of all recipes of the cuisine. */
  private readonly total = signal(0);

  /** The page whose recipes are shown in the list (it changes when the new page has arrived). */
  private readonly shownPage = signal(1);

  /** Whether the recipes are loading, loaded, or could not be loaded. */
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  /** The page that is open. */
  protected readonly currentPage = signal(1);

  /** Number of pages (at least 1). */
  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));

  /** The recipes of the open page, ready to show: number in the list, cooking time, tags and hearts. */
  protected readonly recipes = computed(() =>
    this.items().map((item, index) => {
      const diet = item.diet === 'none' ? undefined : DIET_OPTIONS.find((option) => option.value === item.diet)?.label;
      const time = TIME_OPTIONS.find((option) => option.value === item.timeCategory)?.label;
      return {
        id: item.id,
        number: (this.shownPage() - 1) * PAGE_SIZE + index + 1,
        title: item.title,
        minutes: item.totalMinutes,
        tags: [diet, time].filter((tag): tag is string => !!tag),
        likes: item.likes,
      };
    }),
  );

  /**
   * Page numbers shown below the list: up to five entries, with "..." for the pages in between,
   * for example 1 2 3 ... 8 at the start and 1 ... 5 ... 8 in the middle.
   */
  protected readonly pages = computed<(number | '...')[]>(() => {
    const current = this.currentPage();
    const total = this.totalPages();
    if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
    if (current <= 3) return [1, 2, 3, '...', total];
    if (current >= total - 2) return [1, '...', total - 2, total - 1, total];
    return [1, '...', current, '...', total];
  });

  constructor() {
    if (!this.cuisineKey) {
      void this.router.navigate(['/cookbook'], { replaceUrl: true }); // an address with an unknown cuisine
      return;
    }
    void this.load(1);
  }

  /** Opens the given page. */
  protected goTo(page: number): void {
    const target = Math.min(this.totalPages(), Math.max(1, page));
    if (target === this.currentPage()) return;
    this.currentPage.set(target);
    void this.load(target);
  }

  /** Loads the recipes of a page from the database. */
  private async load(page: number): Promise<void> {
    if (!this.cuisineKey) {
      this.status.set('ready');
      return;
    }
    const request = ++this.loadCount;
    try {
      const result = await this.store.getByCuisine(this.cuisineKey, page, PAGE_SIZE);
      if (request !== this.loadCount) return; // a newer page was asked for in the meantime
      this.items.set(result.items);
      this.total.set(result.total);
      this.shownPage.set(page);
      this.status.set('ready');
    } catch {
      if (request === this.loadCount) this.status.set('error');
    }
  }
}
