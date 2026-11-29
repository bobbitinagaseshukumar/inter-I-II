import apiClient from './apiClient';
import { API_ENDPOINTS } from './apiEndpoints';

export const healthService = {
  /**
   * Retrieves backend service health metadata.
   * @param {AbortSignal} [signal] Optional cancellation signal
   * @returns {Promise<{ status: string, service: string, version: string, database: object, memory: object }>}
   */
  getHealth: async (signal) => {
    const response = await apiClient.get(API_ENDPOINTS.HEALTH, { signal });
    return response.data;
  },

  /**
   * Fast ping checking if backend is reachable (true/false).
   */
  checkConnection: async () => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.HEALTH, { timeout: 3000 });
      return {
        online: response.success === true,
        data: response.data,
      };
    } catch (err) {
      return {
        online: false,
        error: err.message,
      };
    }
  },
};

export default healthService;
