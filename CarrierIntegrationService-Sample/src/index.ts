/**
 * Carrier Integration Service
 * 
 * A modular, extensible service for integrating with shipping carriers.
 * Currently supports UPS with rate shopping operations.
 * 
 * @example
 * ```typescript
 * import { createCarrierService, ServiceLevel } from './index';
 * 
 * const service = createCarrierService();
 * 
 * const rateRequest = {
 *   origin: {
 *     street: '123 Main St',
 *     city: 'Los Angeles',
 *     state: 'CA',
 *     zipCode: '90001',
 *     country: 'US',
 *   },
 *   destination: {
 *     street: '456 Oak Ave',
 *     city: 'New York',
 *     state: 'NY',
 *     zipCode: '10001',
 *     country: 'US',
 *   },
 *   packages: [
 *     {
 *       length: 10,
 *       width: 8,
 *       height: 6,
 *       weight: 5,
 *       dimensionUnit: 'IN',
 *       weightUnit: 'LBS',
 *     },
 *   ],
 *   serviceLevel: ServiceLevel.GROUND,
 * };
 * 
 * const rates = await service.getRates('UPS', rateRequest);
 * console.log(rates);
 * ```
 */


export { RateRequest, RateResponse, RateQuote, Address, Package, ServiceLevel } from './domain/models';
export { ICarrier, IRateOperation, ICarrierRegistry } from './domain/interfaces';

// Error exports
export {
  CarrierIntegrationError,
  ValidationError,
  AuthenticationError,
  NetworkError,
  RateLimitError,
  ApiResponseError,
  ConfigurationError,
} from './errors/CarrierIntegrationError';

// Carrier exports
export { UPSCarrier } from './carriers/ups/UPSCarrier';
export { CarrierRegistry } from './carriers/CarrierRegistry';

// Config exports
export { getConfig, loadConfig, resetConfig } from './config/config';

// Main service
export { CarrierIntegrationService, createCarrierService } from './CarrierIntegrationService';
