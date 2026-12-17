import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ApiErrorCode,
  ApiErrorResponse,
  GenerateRequest,
  GenerateSuccessResponse,
  QuotaInfo,
  QuotaResponse,
} from '../models/recipe.models';

/** An error of the n8n workflow, or `NETWORK_ERROR` when the workflow could not be reached. */
export class ApiError extends Error {
  constructor(
    /** Machine-readable error code from the API contract. */
    readonly code: ApiErrorCode | 'NETWORK_ERROR',
    message: string,
    /** Field-level problems of a `VALIDATION_ERROR`. */
    readonly details: string[] = [],
    /** Remaining quota, when the workflow sent it with the error. */
    readonly quota?: QuotaInfo,
  ) {
    super(message);
  }
}

/** Talks to the n8n workflow (see docs/api-contract.md). */
@Injectable({ providedIn: 'root' })
export class RecipeApi {
  private readonly http = inject(HttpClient);

  /**
   * Asks the workflow for 3 recipes. This takes several seconds because the AI writes the recipes.
   * @param request The ingredients and preferences of the user.
   * @returns The 3 recipes and the remaining quota.
   * @throws ApiError when the workflow answers with an error or cannot be reached.
   */
  async generate(request: GenerateRequest): Promise<GenerateSuccessResponse> {
    return this.call(this.http.post<GenerateSuccessResponse>(`${environment.n8nUrl}/generate-recipes`, request));
  }

  /**
   * Reads how many recipe generations are left for the caller's IP address and for the whole app today.
   * @throws ApiError when the workflow answers with an error or cannot be reached.
   */
  async getQuota(): Promise<QuotaInfo> {
    const response = await this.call(this.http.get<QuotaResponse>(`${environment.n8nUrl}/quota`));
    return response.quota;
  }

  /** Waits for a request and turns every failure into an ApiError. */
  private async call<T>(request: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw this.toApiError(error);
    }
  }

  /**
   * Turns an error of the HTTP request into an ApiError. The error answer of n8n keeps its code and message,
   * everything else (no connection, server down) becomes NETWORK_ERROR.
   * @param error The error thrown by the request.
   * @returns The error with a code and a message for the user.
   */
  private toApiError(error: unknown): ApiError {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as Partial<ApiErrorResponse> | null;
      if (body?.status === 'error' && body.code) {
        return new ApiError(body.code, body.message ?? 'Something went wrong.', body.details, body.quota);
      }
    }
    return new ApiError('NETWORK_ERROR', 'The recipe service cannot be reached right now. Please try again later.');
  }
}
