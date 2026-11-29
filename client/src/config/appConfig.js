export const appConfig = {
  name: 'college-management-system',
  title: 'College Management & Student Portal System',
  version: '1.0.0',
  currentStage: 'STAGE 01 — PART 01',
  stageName: 'Project Initialization, Repository Structure & Development Environment',
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  environment: import.meta.env.MODE || 'development',
  academicStructure: {
    years: ['1st Year', '2nd Year'],
    branches: ['MPC', 'BiPC', 'MA'],
    session: '2026-2027',
  },
};

export default appConfig;
