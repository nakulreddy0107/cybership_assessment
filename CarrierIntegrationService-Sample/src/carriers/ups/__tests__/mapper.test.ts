import { UPSMapper } from '../mapper';
import { RateRequest, ServiceLevel } from '../../../domain/models';
import { UPSRateResponse } from '../types';

describe('UPSMapper', () => {
  describe('toUPSRateRequest', () => {
    const domainRequest: RateRequest = {
      origin: {
        street: '123 Main St',
        city: 'Los Angeles',
        state: 'CA',
        zipCode: '90001',
        country: 'US',
      },
      destination: {
        street: '456 Oak Ave',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'US',
      },
      packages: [
        {
          length: 10,
          width: 8,
          height: 6,
          weight: 5,
          dimensionUnit: 'IN' as const,
          weightUnit: 'LBS' as const,
        },
      ],
    };

    it('should map addresses correctly', () => {
      const upsRequest = UPSMapper.toUPSRateRequest(domainRequest);

      expect(upsRequest.RateRequest.Shipment.ShipFrom.Address).toEqual({
        AddressLine: ['123 Main St'],
        City: 'Los Angeles',
        StateProvinceCode: 'CA',
        PostalCode: '90001',
        CountryCode: 'US',
      });

      expect(upsRequest.RateRequest.Shipment.ShipTo.Address).toEqual({
        AddressLine: ['456 Oak Ave'],
        City: 'New York',
        StateProvinceCode: 'NY',
        PostalCode: '10001',
        CountryCode: 'US',
      });
    });

    it('should map package dimensions and weight', () => {
      const upsRequest = UPSMapper.toUPSRateRequest(domainRequest);
      const pkg = upsRequest.RateRequest.Shipment.Package[0];

      expect(pkg.Dimensions).toEqual({
        UnitOfMeasurement: { Code: 'IN' },
        Length: '10',
        Width: '8',
        Height: '6',
      });

      expect(pkg.PackageWeight).toEqual({
        UnitOfMeasurement: { Code: 'LBS' },
        Weight: '5',
      });
    });

    it('should map multiple packages', () => {
      const multiPackageRequest = {
        ...domainRequest,
        packages: [
          domainRequest.packages[0],
          {
            length: 12,
            width: 10,
            height: 8,
            weight: 10,
            dimensionUnit: 'IN' as const,
            weightUnit: 'LBS' as const,
          },
        ],
      };

      const upsRequest = UPSMapper.toUPSRateRequest(multiPackageRequest);

      expect(upsRequest.RateRequest.Shipment.Package).toHaveLength(2);
      expect(upsRequest.RateRequest.Shipment.Package[1].PackageWeight.Weight).toBe('10');
    });

    it('should include service code when service level is specified', () => {
      const requestWithService = {
        ...domainRequest,
        serviceLevel: ServiceLevel.GROUND,
      };

      const upsRequest = UPSMapper.toUPSRateRequest(requestWithService);

      expect(upsRequest.RateRequest.Shipment.Service).toBeDefined();
      expect(upsRequest.RateRequest.Shipment.Service?.Code).toBe('03');
    });

    it('should not include service code when no service level specified', () => {
      const upsRequest = UPSMapper.toUPSRateRequest(domainRequest);

      expect(upsRequest.RateRequest.Shipment.Service).toBeUndefined();
    });

    it('should map all service levels correctly', () => {
      const serviceLevelMap: Record<ServiceLevel, string> = {
        [ServiceLevel.GROUND]: '03',
        [ServiceLevel.TWO_DAY]: '02',
        [ServiceLevel.NEXT_DAY]: '01',
        [ServiceLevel.NEXT_DAY_EARLY_AM]: '14',
        [ServiceLevel.THREE_DAY]: '12',
        [ServiceLevel.STANDARD]: '11',
        [ServiceLevel.EXPRESS]: '07',
      };

      Object.entries(serviceLevelMap).forEach(([level, code]) => {
        const request = {
          ...domainRequest,
          serviceLevel: level as ServiceLevel,
        };

        const upsRequest = UPSMapper.toUPSRateRequest(request);
        expect(upsRequest.RateRequest.Shipment.Service?.Code).toBe(code);
      });
    });

    it('should handle metric units', () => {
      const metricRequest: RateRequest = {
        ...domainRequest,
        packages: [
          {
            length: 25,
            width: 20,
            height: 15,
            weight: 2.5,
            dimensionUnit: 'CM' as const,
            weightUnit: 'KGS' as const,
          },
        ],
      };

      const upsRequest = UPSMapper.toUPSRateRequest(metricRequest);
      const pkg = upsRequest.RateRequest.Shipment.Package[0];

      expect(pkg.Dimensions.UnitOfMeasurement.Code).toBe('CM');
      expect(pkg.PackageWeight.UnitOfMeasurement.Code).toBe('KGS');
    });
  });

  describe('fromUPSRateResponse', () => {
    const mockUPSResponse: UPSRateResponse = {
      RateResponse: {
        Response: {
          ResponseStatus: {
            Code: '1',
            Description: 'Success',
          },
        },
        RatedShipment: [
          {
            Service: {
              Code: '03',
              Description: 'UPS Ground',
            },
            TotalCharges: {
              CurrencyCode: 'USD',
              MonetaryValue: '25.50',
            },
            TransportationCharges: {
              CurrencyCode: 'USD',
              MonetaryValue: '23.00',
            },
            ServiceOptionsCharges: {
              CurrencyCode: 'USD',
              MonetaryValue: '2.50',
            },
            GuaranteedDelivery: {
              BusinessDaysInTransit: '5',
            },
          },
          {
            Service: {
              Code: '01',
            },
            TotalCharges: {
              CurrencyCode: 'USD',
              MonetaryValue: '75.00',
            },
            TransportationCharges: {
              CurrencyCode: 'USD',
              MonetaryValue: '75.00',
            },
            GuaranteedDelivery: {
              BusinessDaysInTransit: '1',
            },
          },
        ],
      },
    };

    it('should parse UPS response to domain model', () => {
      const domainResponse = UPSMapper.fromUPSRateResponse(mockUPSResponse);

      expect(domainResponse.quotes).toHaveLength(2);
      expect(domainResponse.timestamp).toBeInstanceOf(Date);
    });

    it('should map rate quotes correctly', () => {
      const domainResponse = UPSMapper.fromUPSRateResponse(mockUPSResponse);

      const groundQuote = domainResponse.quotes[0];
      expect(groundQuote.serviceLevel).toBe('GROUND');
      expect(groundQuote.serviceName).toBe('UPS Ground');
      expect(groundQuote.totalCost).toBe(25.50);
      expect(groundQuote.currency).toBe('USD');
      expect(groundQuote.deliveryDays).toBe(5);
      expect(groundQuote.carrierCode).toBe('UPS');
    });

    it('should include metadata', () => {
      const domainResponse = UPSMapper.fromUPSRateResponse(mockUPSResponse);

      const quote = domainResponse.quotes[0];
      expect(quote.metadata).toBeDefined();
      expect(quote.metadata?.upsServiceCode).toBe('03');
      expect(quote.metadata?.transportationCharges).toBe('23.00');
      expect(quote.metadata?.serviceOptionsCharges).toBe('2.50');
    });

    it('should handle missing service description', () => {
      const domainResponse = UPSMapper.fromUPSRateResponse(mockUPSResponse);

      const nextDayQuote = domainResponse.quotes[1];
      expect(nextDayQuote.serviceName).toBe('UPS Next Day Air');
    });

    it('should handle unknown service codes', () => {
      const unknownServiceResponse: UPSRateResponse = {
        RateResponse: {
          Response: {
            ResponseStatus: {
              Code: '1',
              Description: 'Success',
            },
          },
          RatedShipment: [
            {
              Service: {
                Code: '99',
              },
              TotalCharges: {
                CurrencyCode: 'USD',
                MonetaryValue: '50.00',
              },
              TransportationCharges: {
                CurrencyCode: 'USD',
                MonetaryValue: '50.00',
              },
            },
          ],
        },
      };

      const domainResponse = UPSMapper.fromUPSRateResponse(unknownServiceResponse);

      expect(domainResponse.quotes[0].serviceLevel).toBe('99');
      expect(domainResponse.quotes[0].serviceName).toBe('UPS Service');
    });

    it('should handle missing delivery information', () => {
      const noDeliveryResponse: UPSRateResponse = {
        RateResponse: {
          Response: {
            ResponseStatus: {
              Code: '1',
              Description: 'Success',
            },
          },
          RatedShipment: [
            {
              Service: {
                Code: '03',
              },
              TotalCharges: {
                CurrencyCode: 'USD',
                MonetaryValue: '25.50',
              },
              TransportationCharges: {
                CurrencyCode: 'USD',
                MonetaryValue: '25.50',
              },
            },
          ],
        },
      };

      const domainResponse = UPSMapper.fromUPSRateResponse(noDeliveryResponse);

      expect(domainResponse.quotes[0].deliveryDays).toBeUndefined();
    });
  });
});
