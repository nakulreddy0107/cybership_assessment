import { RateRequest, RateResponse } from './models';

/**
 * Base interface for all carrier operations
 * This allows extensibility for operations like tracking, labels, etc.
 */
export interface ICarrierOperation<TRequest, TResponse> {
  execute(request: TRequest): Promise<TResponse>;
}

/**
 * Rate shopping operation interface
 */
export interface IRateOperation extends ICarrierOperation<RateRequest, RateResponse> {
  execute(request: RateRequest): Promise<RateResponse>;
}

/**
 * Base carrier interface
 * Each carrier implementation should provide operations via this interface
 */
export interface ICarrier {
  readonly name: string;
  readonly code: string;

  /**
   * Get the rate shopping operation for this carrier
   */
  getRateOperation(): IRateOperation;

  // Future operations can be added here:
  // getLabelOperation(): ILabelOperation;
  // getTrackingOperation(): ITrackingOperation;
  // getAddressValidationOperation(): IAddressValidationOperation;
}

/**
 * Carrier registry for managing multiple carriers
 */
export interface ICarrierRegistry {
  register(carrier: ICarrier): void;
  getCarrier(code: string): ICarrier | undefined;
  getAllCarriers(): ICarrier[];
}
