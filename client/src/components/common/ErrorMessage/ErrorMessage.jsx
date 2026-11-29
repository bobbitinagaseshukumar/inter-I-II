import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from '../Button/Button';

export const ErrorMessage = ({
  title = 'An error occurred',
  message,
  onRetry,
  className = '',
  compact = false,
}) => {
  if (compact) {
    return (
      <div className={`p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-xs text-rose-800 ${className}`}>
        <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          {message && <p className="text-rose-700 mt-0.5">{message}</p>}
        </div>
        {onRetry && (
          <button
            onClick={onRetry}
            className="text-rose-700 hover:text-rose-900 font-semibold underline text-[11px]"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`p-6 bg-white border border-rose-200 rounded-xl shadow-xs text-center max-w-md mx-auto space-y-3 ${className}`}>
      <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {message && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{message}</p>}
      </div>
      {onRetry && (
        <div className="pt-2">
          <Button variant="danger" size="sm" icon={RefreshCw} onClick={onRetry}>
            Retry Request
          </Button>
        </div>
      )}
    </div>
  );
};

export default ErrorMessage;
