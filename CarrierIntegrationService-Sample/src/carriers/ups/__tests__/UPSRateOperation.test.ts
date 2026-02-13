import nock from 'nock';
import { UPSRateOperation } from '../UPSRateOperation';
import { UPSAuthManager } from '../UPSAuthManager';
import { UPSConfig } from '../../../config/config';
import { RateRequest, ServiceLevel } from '../../../domain/models';
import { ValidationError, NetworkError, ApiResponseError, RateLimitError } from '../../../errors/CarrierIntegrationError';
import { UPSRateResponse } from '../types';

describe('UPSRateOperation', () => {
  let rateOperation: UPSRateOperation;
  let authManager: UPSAuthManager;
  let config: UPSConfig;

  const validRateRequest: RateRequest = {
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

  const mockUPSSuccessResponse: UPSRateResponse = {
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
            Code: '02',
            Description: 'UPS 2nd Day Air',
          },
          TotalCharges: {
            CurrencyCode: 'USD',
            MonetaryValue: '45.00',
          },
          TransportationCharges: {
            CurrencyCode: 'USD',
            MonetaryValue: '43.00',
          },
          GuaranteedDelivery: {
            BusinessDaysInTransit: '2',
          },
        },
      ],
    },
  };

  beforeEach(() => {
    config = {
      clientId: 'test_client_id',
      clientSecret: 'test_client_secret',
      apiBaseUrl: 'https://test.ups.com/api',
      authUrl: 'https://test.ups.com/oauth/token',
      requestTimeout: 5000,
      tokenCacheBufferSeconds: 300,
    };

    authManager = new UPSAuthManager(config);
    rateOperation = new UPSRateOperation(config, authManager);

    nock.cleanAll();
    
    // Mock auth token for all tests
    nock('https://test.ups.com')
      .persist()
      .post('/oauth/token')
      .reply(200, {
        access_token: 'test_token',
        token_type: 'Bearer',
        expires_in: 3600,
      });
  });

  afterEach(() => {
    nock.cleanAll();
  });

  describe('Request Building', () => {
    it('should build correct UPS request payload from domain model', async () => {
      let capturedRequest: any;

      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(function (uri, requestBody) {
          capturedRequest = requestBody;
          return [200, mockUPSSuccessResponse];
        });

      await rateOperation.execute(validRateRequest);

      expect(capturedRequest).toBeDefined();
      expect(capturedRequest.RateRequest).toBeDefined();
      expect(capturedRequest.RateRequest.Shipment.ShipFrom.Address.City).toBe('Los Angeles');
      expect(capturedRequest.RateRequest.Shipment.ShipTo.Address.City).toBe('New York');
      expect(capturedRequest.RateRequest.Shipment.Package).toHaveLength(1);
      expect(capturedRequest.RateRequest.Shipment.Package[0].Dimensions.Length).toBe('10');
      expect(capturedRequest.RateRequest.Shipment.Package[0].PackageWeight.Weight).toBe('5');
    });

    it('should include service code when service level is specified', async () => {
      let capturedRequest: any;

      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(function (uri, requestBody) {
          capturedRequest = requestBody;
          return [200, mockUPSSuccessResponse];
        });

      const requestWithService = {
        ...validRateRequest,
        serviceLevel: ServiceLevel.GROUND,
      };

      await rateOperation.execute(requestWithService);

      expect(capturedRequest.RateRequest.Shipment.Service).toBeDefined();
      expect(capturedRequest.RateRequest.Shipment.Service.Code).toBe('03');
    });

    it('should handle multiple packages', async () => {
      let capturedRequest: any;

      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(function (uri, requestBody) {
          capturedRequest = requestBody;
          return [200, mockUPSSuccessResponse];
        });

      const multiPackageRequest = {
        ...validRateRequest,
        packages: [
          validRateRequest.packages[0],
          { ...validRateRequest.packages[0], weight: 10 },
        ],
      };

      await rateOperation.execute(multiPackageRequest);

      expect(capturedRequest.RateRequest.Shipment.Package).toHaveLength(2);
      expect(capturedRequest.RateRequest.Shipment.Package[1].PackageWeight.Weight).toBe('10');
    });

    it('should include authorization header', async () => {
      let capturedHeaders: any;

      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(function () {
          capturedHeaders = this.req.headers;
          return [200, mockUPSSuccessResponse];
        });

      await rateOperation.execute(validRateRequest);

      expect(capturedHeaders.authorization).toBe('Bearer test_token');
      expect(capturedHeaders['content-type']).toBe('application/json');
    });
  });

  describe('Response Parsing', () => {
    it('should parse successful response and normalize to domain model', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(200, mockUPSSuccessResponse);

      const result = await rateOperation.execute(validRateRequest);

      expect(result.quotes).toHaveLength(2);
      
      // First quote (Ground)
      expect(result.quotes[0].serviceLevel).toBe('GROUND');
      expect(result.quotes[0].serviceName).toBe('UPS Ground');
      expect(result.quotes[0].totalCost).toBe(25.50);
      expect(result.quotes[0].currency).toBe('USD');
      expect(result.quotes[0].deliveryDays).toBe(5);
      expect(result.quotes[0].carrierCode).toBe('UPS');

      // Second quote (2-Day)
      expect(result.quotes[1].serviceLevel).toBe('TWO_DAY');
      expect(result.quotes[1].serviceName).toBe('UPS 2nd Day Air');
      expect(result.quotes[1].totalCost).toBe(45.00);
      expect(result.quotes[1].deliveryDays).toBe(2);
    });

    it('should include metadata in response', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(200, mockUPSSuccessResponse);

      const result = await rateOperation.execute(validRateRequest);

      expect(result.quotes[0].metadata).toBeDefined();
      expect(result.quotes[0].metadata?.upsServiceCode).toBe('03');
      expect(result.quotes[0].metadata?.transportationCharges).toBe('23.00');
    });

    it('should include timestamp in response', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(200, mockUPSSuccessResponse);

      const before = new Date();
      const result = await rateOperation.execute(validRateRequest);
      const after = new Date();

      expect(result.timestamp).toBeDefined();
      expect(result.timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(result.timestamp.getTime()).toBeLessThanOrEqual(after.getTime());
    });
  });

  describe('Validation', () => {
    it('should throw ValidationError for invalid request', async () => {
      const invalidRequest = {
        ...validRateRequest,
        origin: {
          ...validRateRequest.origin,
          state: 'INVALID',
        },
      };

      await expect(rateOperation.execute(invalidRequest as any)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing required fields', async () => {
      const invalidRequest = {
        ...validRateRequest,
        packages: [],
      };

      await expect(rateOperation.execute(invalidRequest)).rejects.toThrow(ValidationError);
    });
  });

  describe('Error Handling', () => {
    it('should handle network timeout', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .delayConnection(10000)
        .reply(200, mockUPSSuccessResponse);

      await expect(rateOperation.execute(validRateRequest)).rejects.toThrow(NetworkError);
    }, 10000); 

    it('should handle connection failure', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .replyWithError('Connection refused');

      await expect(rateOperation.execute(validRateRequest)).rejects.toThrow(NetworkError);
    });

    it('should handle 429 rate limit error', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(429, { error: 'Rate limit exceeded' }, { 'retry-after': '60' });

      await expect(rateOperation.execute(validRateRequest)).rejects.toThrow(RateLimitError);
    });

    it('should handle 400 bad request', async () => {
      const errorResponse = {
        response: {
          errors: [
            {
              code: 'INVALID_REQUEST',
              message: 'Invalid shipment data',
            },
          ],
        },
      };

      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(400, errorResponse);

      await expect(rateOperation.execute(validRateRequest)).rejects.toThrow(ApiResponseError);
    });

    it('should handle 500 server error', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(500, { error: 'Internal server error' });

      await expect(rateOperation.execute(validRateRequest)).rejects.toThrow(ApiResponseError);
    });

    it('should handle malformed JSON response', async () => {
      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(200, 'Not a JSON response');

      await expect(rateOperation.execute(validRateRequest)).rejects.toThrow();
    });

    it('should extract error messages from UPS error response', async () => {
      const errorResponse = {
        response: {
          errors: [
            {
              code: 'ERR001',
              message: 'Invalid postal code',
            },
          ],
        },
      };

      nock('https://test.ups.com')
        .post('/api/rating/v1/Rate')
        .reply(400, errorResponse);

      try {
        await rateOperation.execute(validRateRequest);
        fail('Should have thrown error');
      } catch (error: any) {
        expect(error).toBeInstanceOf(ApiResponseError);
        expect(error.message).toContain('Invalid postal code');
      }
    });
  });
});
