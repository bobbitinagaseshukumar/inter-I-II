import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SettingsProvider } from './context/SettingsContext';
import AppRouter from './routes/index';
import RouteErrorBoundary from './routes/RouteErrorBoundary';

export function App() {
  return (
    <RouteErrorBoundary>
      <BrowserRouter>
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
