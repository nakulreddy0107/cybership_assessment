import { Address, Package, RateRequest, RateResponse, RateQuote, ServiceLevel } from '../../domain/models';
import { UPSRateRequest, UPSRateResponse, UPS_SERVICE_CODES, UPS_SERVICE_NAMES } from './types';

/**
 * Maps domain models to/from UPS API format
 */
export class UPSMapper {
  /**
   * Converts domain RateRequest to UPS API format
   */
  static toUPSRateRequest(request: RateRequest): UPSRateRequest {
    const shipment: UPSRateRequest['RateRequest']['Shipment'] = {
      Shipper: {
        Address: this.mapAddress(request.origin),
      },
      ShipTo: {
        Address: this.mapAddress(request.destination),
      },
      ShipFrom: {
        Address: this.mapAddress(request.origin),
      },
      Package: request.packages.map((pkg) => this.mapPackage(pkg)),
    };

    if (request.serviceLevel) {
      const serviceCode = this.mapServiceLevel(request.serviceLevel);
      if (serviceCode) {
        shipment.Service = {
          Code: serviceCode,
        };
      }
    }

    return {
      RateRequest: {
        Request: {
          TransactionReference: {
            CustomerContext: 'Rate Request',
          },
        },
        Shipment: shipment,
      },
    };
  }

  /**
   * Converts UPS API response to domain RateResponse
   */
  static fromUPSRateResponse(upsResponse: UPSRateResponse): RateResponse {
    const quotes: RateQuote[] = upsResponse.RateResponse.RatedShipment.map((ratedShipment) => {
      const serviceCode = ratedShipment.Service.Code;
      const serviceName = UPS_SERVICE_NAMES[serviceCode] || ratedShipment.Service.Description || 'UPS Service';
      
      const totalCost = parseFloat(ratedShipment.TotalCharges.MonetaryValue);
      const currency = ratedShipment.TotalCharges.CurrencyCode;

      let deliveryDays: number | undefined;
      if (ratedShipment.GuaranteedDelivery?.BusinessDaysInTransit) {
        deliveryDays = parseInt(ratedShipment.GuaranteedDelivery.BusinessDaysInTransit, 10);
      }

      return {
        serviceLevel: this.mapServiceCodeToLevel(serviceCode),
        serviceName,
        totalCost,
        currency,
        deliveryDays,
        carrierCode: 'UPS',
        metadata: {
          upsServiceCode: serviceCode,
          transportationCharges: ratedShipment.TransportationCharges.MonetaryValue,
          serviceOptionsCharges: ratedShipment.ServiceOptionsCharges?.MonetaryValue,
        },
      };
    });

    return {
      quotes,
      timestamp: new Date(),
    };
  }

  /**
   * Map domain Address to UPS Address format
   */
  private static mapAddress(address: Address): UPSRateRequest['RateRequest']['Shipment']['Shipper']['Address'] {
    return {
      AddressLine: [address.street],
      City: address.city,
      StateProvinceCode: address.state,
      PostalCode: address.zipCode,
      CountryCode: address.country,
    };
  }

  /**
   * Map domain Package to UPS Package format
   */
  private static mapPackage(pkg: Package): UPSRateRequest['RateRequest']['Shipment']['Package'][0] {
    // UPS dimension unit codes: IN = inches, CM = centimeters
    const dimensionCode = pkg.dimensionUnit === 'IN' ? 'IN' : 'CM';
    
    // UPS weight unit codes: LBS = pounds, KGS = kilograms
    const weightCode = pkg.weightUnit === 'LBS' ? 'LBS' : 'KGS';

    return {
      PackagingType: {
        Code: '02', 
        Description: 'Customer Supplied',
      },
      Dimensions: {
        UnitOfMeasurement: {
          Code: dimensionCode,
        },
        Length: pkg.length.toString(),
        Width: pkg.width.toString(),
        Height: pkg.height.toString(),
      },
      PackageWeight: {
        UnitOfMeasurement: {
          Code: weightCode,
        },
        Weight: pkg.weight.toString(),
      },
    };
  }

  /**
   * Map domain ServiceLevel to UPS service code
   */
  private static mapServiceLevel(serviceLevel: ServiceLevel): string | null {
    const mapping: Record<ServiceLevel, string> = {
      [ServiceLevel.GROUND]: UPS_SERVICE_CODES.GROUND,
      [ServiceLevel.TWO_DAY]: UPS_SERVICE_CODES.TWO_DAY,
      [ServiceLevel.NEXT_DAY]: UPS_SERVICE_CODES.NEXT_DAY,
      [ServiceLevel.NEXT_DAY_EARLY_AM]: UPS_SERVICE_CODES.NEXT_DAY_EARLY_AM,
      [ServiceLevel.THREE_DAY]: UPS_SERVICE_CODES.THREE_DAY,
      [ServiceLevel.STANDARD]: UPS_SERVICE_CODES.STANDARD,
      [ServiceLevel.EXPRESS]: UPS_SERVICE_CODES.EXPRESS,
    };

    return mapping[serviceLevel] || null;
  }

  /**
   * Map UPS service code back to domain ServiceLevel
   */
  private static mapServiceCodeToLevel(serviceCode: string): string {
    const reverseMapping: Record<string, ServiceLevel> = {
      [UPS_SERVICE_CODES.GROUND]: ServiceLevel.GROUND,
      [UPS_SERVICE_CODES.TWO_DAY]: ServiceLevel.TWO_DAY,
      [UPS_SERVICE_CODES.NEXT_DAY]: ServiceLevel.NEXT_DAY,
      [UPS_SERVICE_CODES.NEXT_DAY_EARLY_AM]: ServiceLevel.NEXT_DAY_EARLY_AM,
      [UPS_SERVICE_CODES.THREE_DAY]: ServiceLevel.THREE_DAY,
      [UPS_SERVICE_CODES.STANDARD]: ServiceLevel.STANDARD,
      [UPS_SERVICE_CODES.EXPRESS]: ServiceLevel.EXPRESS,
    };

    return reverseMapping[serviceCode] || serviceCode;
  }
}
