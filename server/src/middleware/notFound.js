import { ApiError } from '../utils/apiError.js';

export const notFound = (req, res, next) => {
  const error = ApiError.notFound(`Cannot ${req.method} ${req.originalUrl}`);
  next(error);
};

export default notFound;
