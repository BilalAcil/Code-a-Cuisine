import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RecipeResults } from '../services/recipe-results';

/**
 * Lets the user open the results page only when recipes were generated.
 * Otherwise (for example after a reload) the user is sent to the start of the generator.
 */
export const resultsGuard: CanActivateFn = () => {
  const hasRecipes = inject(RecipeResults).recipes().length > 0;
  return hasRecipes || inject(Router).createUrlTree(['/generate']);
};
