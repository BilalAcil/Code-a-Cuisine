import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InfoDialog } from '../../components/info-dialog/info-dialog';
import { ApiError, RecipeApi } from '../../services/recipe-api';
import { RecipeFormService } from '../../services/recipe-form';
import { RecipeResults } from '../../services/recipe-results';

/** The animation takes this long (milliseconds); the results are shown after it, not in the middle of it. */
const ANIMATION_MS = 8000;

/** What the error pop-up shows and where its button leads. */
interface ErrorMessage {
  heading: string;
  message: string;
  actionLabel: string;
  actionLink: string;
}

/**
 * Loading page with an animated salad bowl, shown while the n8n workflow and the AI write the recipes.
 * It moves on to the results when the recipes have arrived (and the animation has played once).
 * If something goes wrong, a pop-up explains it and leads the user back.
 */
@Component({
  selector: 'app-loading',
  imports: [RouterLink, InfoDialog],
  templateUrl: './loading.html',
  styleUrls: ['./loading.scss', './loading.mobile.scss'],
})
export class Loading {
  private readonly router = inject(Router);
  private readonly api = inject(RecipeApi);
  private readonly recipeForm = inject(RecipeFormService);
  private readonly results = inject(RecipeResults);

  /** The message of the error pop-up, or null while everything is fine. */
  protected readonly error = signal<ErrorMessage | null>(null);

  constructor() {
    void this.generate();
  }

  /** Sends the request and shows the results, or the error pop-up. */
  private async generate(): Promise<void> {
    try {
      const [response] = await Promise.all([
        this.api.generate(this.recipeForm.toRequest()),
        new Promise((resolve) => setTimeout(resolve, ANIMATION_MS)),
      ]);
      this.results.set(response.recipes, response.quota);
      await this.router.navigate(['/results']);
    } catch (error) {
      this.error.set(this.toMessage(error));
    }
  }

  /** Called when the pop-up is closed: the user goes back to the preferences. */
  protected goBack(): void {
    void this.router.navigate(['/generate/preferences']);
  }

  /** Turns an error into the text of the pop-up. */
  private toMessage(error: unknown): ErrorMessage {
    const api = error instanceof ApiError ? error : new ApiError('NETWORK_ERROR', 'Something went wrong.');
    switch (api.code) {
      case 'IP_QUOTA_EXCEEDED':
      case 'GLOBAL_QUOTA_EXCEEDED':
        return {
          heading: 'Ups! Daily limit reached',
          message: `${api.message} Meanwhile, find inspiration in the cookbook.`,
          actionLabel: 'Go to cookbook',
          actionLink: '/cookbook',
        };
      case 'RATE_LIMITED':
        return {
          heading: 'Ups! Not so fast',
          message: api.message,
          actionLabel: 'Back to preferences',
          actionLink: '/generate/preferences',
        };
      case 'VALIDATION_ERROR':
        return {
          heading: 'Ups! Check your input',
          message: 'Some of your ingredients or choices are not valid. Please check them and try again.',
          actionLabel: 'Back to ingredients',
          actionLink: '/generate',
        };
      default:
        return {
          heading: 'Ups! Something went wrong',
          message: 'The recipes could not be created right now. Please try again in a moment.',
          actionLabel: 'Back to preferences',
          actionLink: '/generate/preferences',
        };
    }
  }
}
