import { ROUTES } from './routePaths';

export const routeConfig = [
  {
    path: ROUTES.ROOT,
    title: 'Development Dashboard',
    isPublic: true,
  },
  {
    path: ROUTES.DEVELOPMENT,
    title: 'System Architecture & Health Monitor',
    isPublic: true,
  },
  {
    path: ROUTES.LOGIN,
    title: 'Portal Authentication',
    isPublic: true,
  },
  {
    path: ROUTES.NOT_FOUND,
    title: '404 - Resource Not Found',
    isPublic: true,
  },
];

export default routeConfig;
