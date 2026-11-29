/**
 * Async Handler Wrapper.
 * Catches rejected promises from asynchronous Express route handlers and forwards them to next(err).
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export default asyncHandler;
