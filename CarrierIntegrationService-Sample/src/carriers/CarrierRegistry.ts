import { ICarrier, ICarrierRegistry } from '../domain/interfaces';

/**
 * Registry for managing multiple carriers
 * Allows easy addition of new carriers without modifying existing code
 */
export class CarrierRegistry implements ICarrierRegistry {
  private carriers: Map<string, ICarrier> = new Map();

  /**
   * Register a carrier
   * @param carrier Carrier to register
   */
  register(carrier: ICarrier): void {
    this.carriers.set(carrier.code, carrier);
  }

  /**
   * Get a carrier by code
   * @param code Carrier code (e.g., 'UPS', 'FEDEX')
   * @returns Carrier instance or undefined if not found
   */
  getCarrier(code: string): ICarrier | undefined {
    return this.carriers.get(code);
  }

  /**
   * Get all registered carriers
   * @returns Array of all carriers
   */
  getAllCarriers(): ICarrier[] {
    return Array.from(this.carriers.values());
  }

  /**
   * Check if a carrier is registered
   * @param code Carrier code
   * @returns true if carrier is registered
   */
  hasCarrier(code: string): boolean {
    return this.carriers.has(code);
  }

  /**
   * Unregister a carrier (useful for testing)
   * @param code Carrier code
   */
  unregister(code: string): boolean {
    return this.carriers.delete(code);
  }


  clear(): void {
    this.carriers.clear();
  }
}
