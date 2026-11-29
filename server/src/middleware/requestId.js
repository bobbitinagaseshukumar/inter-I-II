import crypto from 'crypto';

/**
 * Request ID middleware.
 * Assigns or validates a unique identifier for every HTTP request.
 * Sets the ID on req.id and appends it to response headers as 'X-Request-Id'.
 */
export const requestId = (req, res, next) => {
  const incomingId = req.headers['x-request-id'];

  // Accept incoming ID if safe and within length bounds, otherwise generate new UUID v4
  const safeIdRegex = /^[a-zA-Z0-9_-]{1,64}$/;
  if (incomingId && typeof incomingId === 'string' && safeIdRegex.test(incomingId)) {
    req.id = incomingId;
  } else {
    req.id = crypto.randomUUID();
  }

  res.setHeader('X-Request-Id', req.id);
  next();
};

export default requestId;
