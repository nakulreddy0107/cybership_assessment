import * as dotenv from 'dotenv';
import { ConfigurationError } from '../errors/CarrierIntegrationError';


dotenv.config({debug:false});

/**
 * Configuration interface for UPS carrier
 */
export interface UPSConfig {
  clientId: string;
  clientSecret: string;
  apiBaseUrl: string;
  authUrl: string;
  requestTimeout: number;
  tokenCacheBufferSeconds: number;
}


export interface AppConfig {
  ups: UPSConfig;
}

/**
 * Load and validate configuration from environment variables
 */
export function loadConfig(): AppConfig {
  const upsClientId = process.env.UPS_CLIENT_ID;
  const upsClientSecret = process.env.UPS_CLIENT_SECRET;
  
  if (!upsClientId || !upsClientSecret) {
    throw new ConfigurationError(
      'Missing required UPS credentials. Set UPS_CLIENT_ID and UPS_CLIENT_SECRET environment variables.'
    );
  }

  return {
    ups: {
      clientId: upsClientId,
      clientSecret: upsClientSecret,
      apiBaseUrl: process.env.UPS_API_BASE_URL || 'https://onlinetools.ups.com/api',
      authUrl: process.env.UPS_AUTH_URL || 'https://onlinetools.ups.com/security/v1/oauth/token',
      requestTimeout: parseInt(process.env.REQUEST_TIMEOUT || '30000', 10),
      tokenCacheBufferSeconds: parseInt(process.env.TOKEN_CACHE_BUFFER_SECONDS || '300', 10),
    },
  };
}


let config: AppConfig | null = null;


export function getConfig(): AppConfig {
  if (!config) {
    config = loadConfig();
  }
  return config;
}


export function resetConfig(): void {
  config = null;
}
