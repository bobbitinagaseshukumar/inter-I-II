import morgan from 'morgan';
import { env } from '../config/env.js';

export const requestLogger = env.isProduction ? morgan('combined') : morgan('dev');

export default requestLogger;
