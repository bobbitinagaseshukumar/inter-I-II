/**
 * Normalized API Error representation for client-side handling.
 */

export class ApiClientError extends Error {
  constructor(message, statusCode = 500, errors = [], rawError = null) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.rawError = rawError;
    this.isNetworkError = !rawError?.response && rawError?.request;
    this.isServerError = statusCode >= 500;
    this.isClientError = statusCode >= 400 && statusCode < 500;
    this.isUnauthorized = statusCode === 401;
    this.isForbidden = statusCode === 403;
    this.isNotFound = statusCode === 404;
  }

  static fromAxiosError(error) {
    if (error.response) {
      const data = error.response.data;
      const message = data?.message || `HTTP ${error.response.status}: Request failed`;
      const errors = data?.errors || [];
      return new ApiClientError(message, error.response.status, errors, error);
    }

    if (error.request) {
      return new ApiClientError(
        'Unable to reach server. Please check your network connection or verify the backend service is running.',
        0,
        [],
        error
      );
    }

    return new ApiClientError(error.message || 'An unexpected error occurred', 500, [], error);
  }
}

export default ApiClientError;
