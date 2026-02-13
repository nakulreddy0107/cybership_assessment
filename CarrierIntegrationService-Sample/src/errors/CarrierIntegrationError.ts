/**
 * Base error class for all carrier integration errors
 */
export class CarrierIntegrationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'CarrierIntegrationError';
    Object.setPrototypeOf(this, CarrierIntegrationError.prototype);
  }
}

/**
 * Error for validation failures
 */
export class ValidationError extends CarrierIntegrationError {
  constructor(message: string, details?: unknown) {
    super(message, 'VALIDATION_ERROR', 400, details);
    this.name = 'ValidationError';
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * Error for authentication failures
 */
export class AuthenticationError extends CarrierIntegrationError {
  constructor(message: string, details?: unknown) {
    super(message, 'AUTHENTICATION_ERROR', 401, details);
    this.name = 'AuthenticationError';
    Object.setPrototypeOf(this, AuthenticationError.prototype);
  }
}

/**
 * Error for network/timeout issues
 */
export class NetworkError extends CarrierIntegrationError {
  constructor(message: string, details?: unknown) {
    super(message, 'NETWORK_ERROR', 503, details);
    this.name = 'NetworkError';
    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

/**
 * Error for rate limiting
 */
export class RateLimitError extends CarrierIntegrationError {
  constructor(message: string, retryAfter?: number, details?: unknown) {
    super(message, 'RATE_LIMIT_ERROR', 429, { 
      retryAfter, 
      ...(typeof details === 'object' && details !== null ? details : {}) 
    });
    this.name = 'RateLimitError';
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

/**
 * Error for malformed API responses
 */
export class ApiResponseError extends CarrierIntegrationError {
  constructor(message: string, statusCode: number, details?: unknown) {
    super(message, 'API_RESPONSE_ERROR', statusCode, details);
    this.name = 'ApiResponseError';
    Object.setPrototypeOf(this, ApiResponseError.prototype);
  }
}

/**
 * Error for configuration issues
 */
export class ConfigurationError extends CarrierIntegrationError {
  constructor(message: string, details?: unknown) {
    super(message, 'CONFIGURATION_ERROR', 500, details);
    this.name = 'ConfigurationError';
    Object.setPrototypeOf(this, ConfigurationError.prototype);
  }
}
