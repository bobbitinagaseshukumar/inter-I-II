import { env } from './environment';

export const appConfig = {
  name: env.APP_NAME,
  version: env.APP_VERSION,
  apiUrl: env.API_URL,
  mode: env.MODE,
  isDev: env.IS_DEV,
  isProd: env.IS_PROD,
  currentStage: 'STAGE 01 — PART 02',
  stageName: 'Frontend Configuration, Routing Foundation, API Client, Error Handling & Dev Refinement',
  academicStructure: {
    years: ['1st Year', '2nd Year'],
    branches: ['MPC', 'BiPC', 'MA'],
    session: '2026-2027',
  },
  timeouts: {
    apiRequest: 10000,
    healthCheckInterval: 30000,
  },
};

export default appConfig;
