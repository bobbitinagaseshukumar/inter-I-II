/**
 * Standardized API Response Envelope.
 * Guarantees consistent response structures across all HTTP endpoints.
 */
export class ApiResponse {
  constructor(statusCode, data = null, message = 'Request completed successfully', meta = null, requestId = null) {
    this.success = statusCode >= 200 && statusCode < 400;
    this.statusCode = statusCode;
    this.message = message;
    this.data = data !== undefined ? data : null;
    this.meta = meta !== undefined ? meta : null;
    if (requestId) {
      this.requestId = requestId;
    }
  }

  static success(res, data = null, message = 'Request completed successfully', statusCode = 200, meta = null) {
    const requestId = res.req?.id || null;
    const responsePayload = new ApiResponse(statusCode, data, message, meta, requestId);
    return res.status(statusCode).json(responsePayload);
  }

  static created(res, data = null, message = 'Resource created successfully', meta = null) {
    const requestId = res.req?.id || null;
    const responsePayload = new ApiResponse(201, data, message, meta, requestId);
    return res.status(201).json(responsePayload);
  }

  static noContent(res) {
    return res.status(204).send();
  }
}

export default ApiResponse;
