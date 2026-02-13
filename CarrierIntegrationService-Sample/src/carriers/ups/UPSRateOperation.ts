import axios, { AxiosError } from 'axios';
import { IRateOperation } from '../../domain/interfaces';
import { RateRequest, RateResponse, RateRequestSchema } from '../../domain/models';
import { UPSConfig } from '../../config/config';
import { UPSAuthManager } from './UPSAuthManager';
import { UPSMapper } from './mapper';
import { UPSRateResponse, UPSErrorResponse } from './types';
import {
  ValidationError,
  NetworkError,
  ApiResponseError,
  RateLimitError,
} from '../../errors/CarrierIntegrationError';

/**
 * UPS Rate Shopping Operation
 * Implements rate fetching from UPS Rating API
 */
export class UPSRateOperation implements IRateOperation {
  private readonly rateEndpoint: string;

  constructor(
    private readonly config: UPSConfig,
    private readonly authManager: UPSAuthManager
  ) {
  
    this.rateEndpoint = `${config.apiBaseUrl}/rating/v1/Rate`;
  }

  /**
   * Execute rate shopping request
   * @param request Domain rate request
   * @returns Normalized rate response
   */
  async execute(request: RateRequest): Promise<RateResponse> {
   
    try {
      RateRequestSchema.parse(request);
    } catch (error) {
      throw new ValidationError('Invalid rate request', error);
    }

    const accessToken = await this.authManager.getAccessToken();

    // Convert domain request to UPS format
    const upsRequest = UPSMapper.toUPSRateRequest(request);

    // Make API call
    try {
      const response = await axios.post<UPSRateResponse>(
        this.rateEndpoint,
        upsRequest,
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          timeout: this.config.requestTimeout,
        }
      );

    
      return UPSMapper.fromUPSRateResponse(response.data);
    } catch (error) {
      throw this.handleRateError(error);
    }
  }

  /**
   * Handle rate operation errors
   */
  private handleRateError(error: unknown): Error {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<UPSErrorResponse>;

      // Network/timeout errors
      if (!axiosError.response) {
        if (axiosError.code === 'ECONNABORTED' || axiosError.message.includes('timeout')) {
          return new NetworkError(
            `Request to UPS Rating API timed out after ${this.config.requestTimeout}ms`,
            { originalError: axiosError.message }
          );
        }
        return new NetworkError(
          `Failed to connect to UPS Rating API: ${axiosError.message}`,
          { originalError: axiosError.message }
        );
      }

      // Rate limiting
      if (axiosError.response.status === 429) {
        const retryAfter = axiosError.response.headers['retry-after'];
        return new RateLimitError(
          'UPS Rating API rate limit exceeded',
          retryAfter ? parseInt(retryAfter, 10) : undefined,
          { response: axiosError.response.data }
        );
      }

      // Client errors (4xx)
      if (axiosError.response.status >= 400 && axiosError.response.status < 500) {
        const errorMessage = this.extractErrorMessage(axiosError.response.data);
        return new ApiResponseError(
          `UPS Rating API client error: ${errorMessage}`,
          axiosError.response.status,
          { response: axiosError.response.data }
        );
      }

      // Server errors (5xx)
      if (axiosError.response.status >= 500) {
        const errorMessage = this.extractErrorMessage(axiosError.response.data);
        return new ApiResponseError(
          `UPS Rating API server error: ${errorMessage}`,
          axiosError.response.status,
          { response: axiosError.response.data }
        );
      }

      // Other HTTP errors
      return new ApiResponseError(
        `UPS Rating API returned unexpected status ${axiosError.response.status}`,
        axiosError.response.status,
        { response: axiosError.response.data }
      );
    }


    return new ApiResponseError(
      'Unknown error during UPS rate request',
      500,
      { originalError: error }
    );
  }

  /**
   * Extract error message from UPS error response
   */
  private extractErrorMessage(errorResponse: UPSErrorResponse): string {
   
    if (errorResponse.response?.errors && errorResponse.response.errors.length > 0) {
      return errorResponse.response.errors.map((e) => e.message).join(', ');
    }

    if (errorResponse.Fault?.detail?.Errors?.ErrorDetail?.PrimaryErrorCode) {
      const primaryError = errorResponse.Fault.detail.Errors.ErrorDetail.PrimaryErrorCode;
      return `${primaryError.Code}: ${primaryError.Description}`;
    }

    return 'Unknown error';
  }
}
