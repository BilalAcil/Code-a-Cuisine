import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArrowBlink } from '../../directives/arrow-blink';
import { CUISINE_OPTIONS, DIET_OPTIONS, TIME_OPTIONS } from '../../data/preference-options';
import { RecipeFormService } from '../../services/recipe-form';
import { RecipeResults } from '../../services/recipe-results';

/** Page with the three generated recipes. */
@Component({
  selector: 'app-results',
  imports: [RouterLink, ArrowBlink],
  templateUrl: './results.html',
  styleUrls: ['./results.scss', './results.mobile.scss'],
})
export class Results {
  private readonly recipeForm = inject(RecipeFormService);

  private readonly results = inject(RecipeResults);

  /** The three recipe cards, taken from the recipes the n8n workflow created. */
  protected readonly cards = computed(() =>
    this.results.recipes().map((recipe, index) => ({
      id: recipe.id,
      label: `Recipe ${index + 1}`,
      title: recipe.title,
      minutes: recipe.totalMinutes,
    })),
  );

  /**
   * Labels of the chosen cooking style, time and diet, shown as pills below the introduction.
   * "No preferences" is not shown because it gives the user no information.
   */
  protected readonly choices = computed(() => {
    const cuisine = CUISINE_OPTIONS.find((option) => option.value === this.recipeForm.cuisine())?.label;
    const time = TIME_OPTIONS.find((option) => option.value === this.recipeForm.timeCategory())?.label;
    const diet = this.recipeForm.diet() === 'none'
      ? undefined
      : DIET_OPTIONS.find((option) => option.value === this.recipeForm.diet())?.label;
    return [cuisine, time, diet].filter((label): label is string => !!label);
  });
}
