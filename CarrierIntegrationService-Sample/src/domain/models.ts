import { z } from 'zod';

/**
 * Address schema and type for shipping addresses
 */
export const AddressSchema = z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(2).max(2),
  zipCode: z.string().min(5),
  country: z.string().length(2).default('US'),
});

export type Address = z.infer<typeof AddressSchema>;


export const PackageSchema = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  weight: z.number().positive(),
  dimensionUnit: z.enum(['IN', 'CM']).default('IN'),
  weightUnit: z.enum(['LBS', 'KGS']).default('LBS'),
});

export type Package = z.infer<typeof PackageSchema>;

/**
 * Service level options for shipping
 */
export enum ServiceLevel {
  GROUND = 'GROUND',
  TWO_DAY = 'TWO_DAY',
  NEXT_DAY = 'NEXT_DAY',
  NEXT_DAY_EARLY_AM = 'NEXT_DAY_EARLY_AM',
  THREE_DAY = 'THREE_DAY',
  STANDARD = 'STANDARD',
  EXPRESS = 'EXPRESS',
}

/**
 * Rate request from the caller - carrier-agnostic
 */
export const RateRequestSchema = z.object({
  origin: AddressSchema,
  destination: AddressSchema,
  packages: z.array(PackageSchema).min(1),
  serviceLevel: z.nativeEnum(ServiceLevel).optional(),
  shipDate: z.date().optional(),
});

export type RateRequest = z.infer<typeof RateRequestSchema>;

/**
 * Individual rate quote returned by carrier
 */
export const RateQuoteSchema = z.object({
  serviceLevel: z.string(),
  serviceName: z.string(),
  totalCost: z.number(),
  currency: z.string(),
  deliveryDays: z.number().optional(),
  deliveryDate: z.date().optional(),
  carrierCode: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type RateQuote = z.infer<typeof RateQuoteSchema>;

/**
 * Rate response - normalized across all carriers
 */
export const RateResponseSchema = z.object({
  quotes: z.array(RateQuoteSchema),
  requestId: z.string().optional(),
  timestamp: z.date(),
});

export type RateResponse = z.infer<typeof RateResponseSchema>;
