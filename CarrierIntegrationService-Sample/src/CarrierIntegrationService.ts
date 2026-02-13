import { RateRequest, RateResponse } from './domain/models';
import { CarrierRegistry } from './carriers/CarrierRegistry';
import { UPSCarrier } from './carriers/ups/UPSCarrier';
import { getConfig } from './config/config';
import { CarrierIntegrationError } from './errors/CarrierIntegrationError';

/**
 * Main Carrier Integration Service
 * Provides a unified interface for interacting with multiple carriers
 */
export class CarrierIntegrationService {
  private registry: CarrierRegistry;

  constructor(registry?: CarrierRegistry) {
    this.registry = registry || new CarrierRegistry();
  }

  /**
   * Get rate quotes from a specific carrier
   * @param carrierCode Carrier code (e.g., 'UPS')
   * @param request Rate request
   * @returns Normalized rate response
   */
  async getRates(carrierCode: string, request: RateRequest): Promise<RateResponse> {
    const carrier = this.registry.getCarrier(carrierCode);
    
    if (!carrier) {
      throw new CarrierIntegrationError(
        `Carrier '${carrierCode}' is not registered`,
        'CARRIER_NOT_FOUND',
        404
      );
    }

    const rateOperation = carrier.getRateOperation();
    return rateOperation.execute(request);
  }

  /**
   * Get rate quotes from multiple carriers
   * @param carrierCodes Array of carrier codes
   * @param request Rate request
   * @returns Map of carrier codes to rate responses
   */
  async getRatesFromMultipleCarriers(
    carrierCodes: string[],
    request: RateRequest
  ): Promise<Map<string, RateResponse>> {
    const results = new Map<string, RateResponse>();
    const promises = carrierCodes.map(async (code) => {
      try {
        const response = await this.getRates(code, request);
        results.set(code, response);
      } catch (error) {
        console.warn(`Failed to get rates from ${code}:`, error);
      }
    });

    await Promise.all(promises);
    return results;
  }

  /**
   * Get the carrier registry
   */
  getRegistry(): CarrierRegistry {
    return this.registry;
  }
}

/**
 * Factory function to create a pre-configured service with UPS carrier
 */
export function createCarrierService(): CarrierIntegrationService {
  const config = getConfig();
  const registry = new CarrierRegistry();
  
  const upsCarrier = new UPSCarrier(config.ups);
  registry.register(upsCarrier);

  // Future carriers can be registered here:
  // const fedexCarrier = new FedExCarrier(config.fedex);
  // registry.register(fedexCarrier);

  return new CarrierIntegrationService(registry);
}
