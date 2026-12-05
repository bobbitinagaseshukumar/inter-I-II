import axios from 'axios';
import { env } from '../../config/environment';
import { ApiClientError } from './apiError';

export const apiClient = axios.create({
  baseURL: env.API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 45000,
});

// Request Interceptor: Attach auth header if token exists
apiClient.interceptors.request.use(
  (config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(ApiClientError.fromAxiosError(error))
);

// Response Interceptor: Normalize data and errors
apiClient.interceptors.response.use(
  (response) => {
    // Return standard data payload
    return response.data;
  },
  (error) => {
    const normalizedError = ApiClientError.fromAxiosError(error);

    // Auto logout on 401 if not already on login
    if (normalizedError.isUnauthorized && typeof window !== 'undefined') {
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
      }
    }

    return Promise.reject(normalizedError);
  }
);

export default apiClient;
