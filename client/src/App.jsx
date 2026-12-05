import React, { useEffect } from 'react';
import { BrowserRouter, useLocation, useNavigationType } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SettingsProvider } from './context/SettingsContext';
import AppRouter from './routes/index';
import RouteErrorBoundary from './routes/RouteErrorBoundary';

const scrollPositions = new Map();

const ScrollManager = () => {
  const location = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    const key = `${location.pathname}${location.search}`;
    if (navType === 'POP' && scrollPositions.has(key)) {
      const y = scrollPositions.get(key);
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }));
    } else if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    return () => {
      scrollPositions.set(key, window.scrollY);
    };
  }, [location.pathname, location.search, location.hash, navType]);

  return null;
};

export function App() {
  return (
    <RouteErrorBoundary>
      <BrowserRouter>
        <ScrollManager />
        <SettingsProvider>
          <AuthProvider>
            <ToastProvider>
              <AppRouter />
            </ToastProvider>
          </AuthProvider>
        </SettingsProvider>
      </BrowserRouter>
    </RouteErrorBoundary>
  );
}

export default App;
