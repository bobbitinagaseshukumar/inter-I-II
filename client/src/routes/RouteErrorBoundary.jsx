import React, { Component } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '../components/common/Button/Button';
import { ROUTES } from './routePaths';

export class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error('[RouteErrorBoundary] Uncaught render exception:', error, errorInfo);
    const msg = String(error?.message || '');
    // Automatically recover once if a stale Vercel deployment chunk 404s after navigation
    if (
      (msg.includes('Failed to fetch dynamically imported module') || msg.includes('Importing a module script failed')) &&
      !sessionStorage.getItem('agy_chunk_reload_once')
    ) {
      sessionStorage.setItem('agy_chunk_reload_once', '1');
      window.location.reload();
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleNavigateHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = ROUTES.ROOT;
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback({
          error: this.state.error,
          resetErrorBoundary: this.handleReset,
        });
      }

      const isDev = import.meta.env.DEV;

      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Component Rendering Error</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md leading-relaxed">
            A visual rendering issue occurred while loading this view. The application isolated the error to protect other components.
          </p>

          {isDev && this.state.error && (
            <div className="mt-4 p-3 bg-slate-900 text-rose-300 rounded-lg text-left text-xs font-mono max-w-lg overflow-x-auto border border-slate-800">
              <p className="font-bold">{this.state.error.toString()}</p>
              {this.state.errorInfo?.componentStack && (
                <pre className="mt-2 text-[10px] text-slate-400">
                  {this.state.errorInfo.componentStack}
                </pre>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={this.handleReset}
            >
              Try Again
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Home}
              onClick={this.handleNavigateHome}
            >
              Return to Home
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default RouteErrorBoundary;
