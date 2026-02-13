import axios, { AxiosError } from 'axios';
import { UPSConfig } from '../../config/config';
import { AuthenticationError, NetworkError, RateLimitError } from '../../errors/CarrierIntegrationError';

/**
 * OAuth token response from UPS
 */
interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
}

/**
 * Cached token data
 */
interface CachedToken {
  accessToken: string;
  expiresAt: Date;
}

/**
 * Manages OAuth 2.0 authentication for UPS API
 * Implements token acquisition, caching, and automatic refresh
 */
export class UPSAuthManager {
  private cachedToken: CachedToken | null = null;

  constructor(private readonly config: UPSConfig) {}

  /**
   * Get a valid access token, using cache or fetching new one
   */
  async getAccessToken(): Promise<string> {
    // Check if we have a valid cached token
    if (this.cachedToken && this.isTokenValid(this.cachedToken)) {
      return this.cachedToken.accessToken;
    }

    return this.fetchNewToken();
  }

  /**
   * Check if the cached token is still valid
   * @param token Cached token to check
   * @returns true if token is valid and not expired
   */
  private isTokenValid(token: CachedToken): boolean {
    const now = new Date();
   
    const bufferMs = this.config.tokenCacheBufferSeconds * 1000;
    return token.expiresAt.getTime() - now.getTime() > bufferMs;
  }

  /**
   * Fetch a new access token from UPS OAuth endpoint
   */
  private async fetchNewToken(): Promise<string> {
    try {
      const credentials = Buffer.from(
        `${this.config.clientId}:${this.config.clientSecret}`
      ).toString('base64');

      const response = await axios.post<TokenResponse>(
        this.config.authUrl,
        'grant_type=client_credentials',
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${credentials}`,
          },
          timeout: this.config.requestTimeout,
        }
      );

      const { access_token, expires_in } = response.data;

      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + expires_in);

      this.cachedToken = {
        accessToken: access_token,
        expiresAt,
      };

      return access_token;
    } catch (error) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * Handle authentication errors and convert to domain errors
   */
  private handleAuthError(error: unknown): Error {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;

 
      if (!axiosError.response) {
        return new NetworkError(
          `Failed to connect to UPS OAuth server: ${axiosError.message}`,
          { originalError: axiosError.message }
        );
      }

    
      if (axiosError.response.status === 429) {
        const retryAfter = axiosError.response.headers['retry-after'];
        return new RateLimitError(
          'UPS OAuth rate limit exceeded',
          retryAfter ? parseInt(retryAfter, 10) : undefined,
          { response: axiosError.response.data }
        );
      }

      if (axiosError.response.status === 401 || axiosError.response.status === 403) {
        return new AuthenticationError(
          'UPS authentication failed. Check your credentials.',
          { response: axiosError.response.data }
        );
      }

    
      return new AuthenticationError(
        `UPS authentication failed with status ${axiosError.response.status}`,
        { response: axiosError.response.data }
      );
    }

    
    return new AuthenticationError(
      'Unknown error during UPS authentication',
      { originalError: error }
    );
  }

  /**
   * Clear the cached token
   */
  clearCache(): void {
    this.cachedToken = null;
  }
}
