import { ICarrier, IRateOperation } from '../../domain/interfaces';
import { UPSConfig } from '../../config/config';
import { UPSAuthManager } from './UPSAuthManager';
import { UPSRateOperation } from './UPSRateOperation';

/**
 * UPS Carrier implementation
 * Provides UPS-specific operations (rate shopping, labels, tracking, etc.)
 */
export class UPSCarrier implements ICarrier {
  readonly name = 'United Parcel Service';
  readonly code = 'UPS';

  private readonly authManager: UPSAuthManager;
  private rateOperation: UPSRateOperation | null = null;

  constructor(private readonly config: UPSConfig) {
    this.authManager = new UPSAuthManager(config);
  }

  /**
   * Get the rate shopping operation
   */
  getRateOperation(): IRateOperation {
    if (!this.rateOperation) {
      this.rateOperation = new UPSRateOperation(this.config, this.authManager);
    }
    return this.rateOperation;
  }

  // Future operations can be added here:
  // getLabelOperation(): ILabelOperation {
  //   return new UPSLabelOperation(this.config, this.authManager);
  // }
  //
  // getTrackingOperation(): ITrackingOperation {
  //   return new UPSTrackingOperation(this.config, this.authManager);
  // }
  //
  // getAddressValidationOperation(): IAddressValidationOperation {
  //   return new UPSAddressValidationOperation(this.config, this.authManager);
  // }
}
