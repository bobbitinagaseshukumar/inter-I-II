import helmet from 'helmet';
import { securityConfig } from '../config/security.js';

export const securityHeaders = helmet(securityConfig.helmetOptions);

export default securityHeaders;
