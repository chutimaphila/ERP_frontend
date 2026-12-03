import axios from 'axios';
import { SAFETY_API_BASE_URL, SAFETY_API_CONFIGURATION_ERROR } from 'src/config';
import { publishDriverAuthorizationFailure } from 'src/utils/erpSessionEvents';

export function createSafetyApiClient(options = {}) {
  const client = axios.create({
    withCredentials: true,
    ...options,
    baseURL: SAFETY_API_BASE_URL || undefined
  });
  client.interceptors.request.use((config) => {
    if (SAFETY_API_CONFIGURATION_ERROR) {
      const error = new Error(SAFETY_API_CONFIGURATION_ERROR);
      error.code = 'API_CONFIGURATION_ERROR';
      return Promise.reject(error);
    }
    return config;
  });
  client.interceptors.response.use(
    (response) => response,
    (error) => {
      const url = error && error.config && error.config.url;
      const isDriverRoute = new RegExp(
        '^/api/driver/(?:read(?:\\.php)?|search|get|export|document|'
        + 'profile-image|health-check-document)(?:\\?|$)'
      ).test(url || '');
      const isEmployeeFileRoute = new RegExp(
        '^/api/download/(?:employee_profile|employee_healthcheckup|'
        + 'employee_drivinglicense|employee_criminalrecord)(?:\\?|$)'
      ).test(url || '');
      if (error && error.response && (isDriverRoute || isEmployeeFileRoute)) {
        publishDriverAuthorizationFailure(error.response.status);
      }
      return Promise.reject(error);
    }
  );
  return client;
}

export default createSafetyApiClient;
