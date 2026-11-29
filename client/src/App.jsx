import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import AppRouter from './routes/index';
import RouteErrorBoundary from './routes/RouteErrorBoundary';

export function App() {
  return (
    <RouteErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </BrowserRouter>
    </RouteErrorBoundary>
  );
}

export default App;
