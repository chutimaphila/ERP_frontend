import axios from 'axios';
import { SAFETY_API_BASE_URL, SAFETY_API_CONFIGURATION_ERROR } from 'src/config';

export function createSafetyApiClient(options = {}) {
  const client = axios.create({ ...options, baseURL: SAFETY_API_BASE_URL || undefined });
  client.interceptors.request.use((config) => {
    if (SAFETY_API_CONFIGURATION_ERROR) {
      const error = new Error(SAFETY_API_CONFIGURATION_ERROR);
      error.code = 'API_CONFIGURATION_ERROR';
      return Promise.reject(error);
    }
    return config;
  });
  return client;
}

export default createSafetyApiClient;
