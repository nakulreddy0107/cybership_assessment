/**
 * UPS API types based on the UPS Rating API documentation
 * https://developer.ups.com/tag/Rating?loc=en_US
 */

/**
 * UPS API Request Types
 */
export interface UPSRateRequest {
  RateRequest: {
    Request: {
      TransactionReference?: {
        CustomerContext?: string;
      };
    };
    Shipment: {
      Shipper: {
        Name?: string;
        ShipperNumber?: string;
        Address: {
          AddressLine?: string[];
          City: string;
          StateProvinceCode: string;
          PostalCode: string;
          CountryCode: string;
        };
      };
      ShipTo: {
        Name?: string;
        Address: {
          AddressLine?: string[];
          City: string;
          StateProvinceCode: string;
          PostalCode: string;
          CountryCode: string;
        };
      };
      ShipFrom: {
        Name?: string;
        Address: {
          AddressLine?: string[];
          City: string;
          StateProvinceCode: string;
          PostalCode: string;
          CountryCode: string;
        };
      };
      Service?: {
        Code: string;
        Description?: string;
      };
      Package: Array<{
        PackagingType: {
          Code: string;
          Description?: string;
        };
        Dimensions: {
          UnitOfMeasurement: {
            Code: string;
          };
          Length: string;
          Width: string;
          Height: string;
        };
        PackageWeight: {
          UnitOfMeasurement: {
            Code: string;
          };
          Weight: string;
        };
      }>;
    };
  };
}

/**
 * UPS API Response Types
 */
export interface UPSRateResponse {
  RateResponse: {
    Response: {
      ResponseStatus: {
        Code: string;
        Description: string;
      };
      TransactionReference?: {
        CustomerContext?: string;
      };
    };
    RatedShipment: Array<{
      Service: {
        Code: string;
        Description?: string;
      };
      RatedShipmentAlert?: Array<{
        Code: string;
        Description: string;
      }>;
      BillingWeight?: {
        UnitOfMeasurement: {
          Code: string;
        };
        Weight: string;
      };
      TransportationCharges: {
        CurrencyCode: string;
        MonetaryValue: string;
      };
      ServiceOptionsCharges?: {
        CurrencyCode: string;
        MonetaryValue: string;
      };
      TotalCharges: {
        CurrencyCode: string;
        MonetaryValue: string;
      };
      GuaranteedDelivery?: {
        BusinessDaysInTransit: string;
        DeliveryByTime?: string;
      };
      RatedPackage?: Array<{
        Weight?: string;
      }>;
    }>;
  };
}

/**
 * UPS Error Response
 */
export interface UPSErrorResponse {
  response?: {
    errors?: Array<{
      code: string;
      message: string;
    }>;
  };
  Fault?: {
    detail?: {
      Errors?: {
        ErrorDetail?: {
          PrimaryErrorCode?: {
            Code?: string;
            Description?: string;
          };
        };
      };
    };
  };
}

/**
 * UPS Service Codes mapping
 */
export const UPS_SERVICE_CODES = {
  GROUND: '03',
  TWO_DAY: '02',
  NEXT_DAY: '01',
  NEXT_DAY_EARLY_AM: '14',
  THREE_DAY: '12',
  STANDARD: '11',
  EXPRESS: '07',
} as const;

/**
 * UPS Service Code to Name mapping
 */
export const UPS_SERVICE_NAMES: Record<string, string> = {
  '01': 'UPS Next Day Air',
  '02': 'UPS 2nd Day Air',
  '03': 'UPS Ground',
  '07': 'UPS Worldwide Express',
  '08': 'UPS Worldwide Expedited',
  '11': 'UPS Standard',
  '12': 'UPS 3 Day Select',
  '13': 'UPS Next Day Air Saver',
  '14': 'UPS Next Day Air Early AM',
  '54': 'UPS Worldwide Express Plus',
  '59': 'UPS 2nd Day Air AM',
  '65': 'UPS Saver',
};
