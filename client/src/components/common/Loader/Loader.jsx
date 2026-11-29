import React from 'react';
import { GraduationCap } from 'lucide-react';

export const Loader = ({ size = 'md', text = 'Loading...', className = '' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div className={`flex flex-col items-center justify-center p-6 space-y-3 ${className}`} role="status">
      <div
        className={`${sizeClasses[size] || sizeClasses.md} border-indigo-600 border-t-transparent rounded-full animate-spin`}
      />
      {text && <p className="text-xs font-medium text-slate-500 tracking-wide">{text}</p>}
      <span className="sr-only">{text || 'Loading'}</span>
    </div>
  );
};

export const FullPageLoader = ({ message = 'Loading institutional portal...' }) => {
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-center">
      <div className="relative mb-6">
        <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-xl shadow-indigo-600/30">
          <GraduationCap className="w-9 h-9" />
        </div>
        <div className="absolute -inset-1 border-2 border-indigo-400 border-t-transparent rounded-2xl animate-spin pointer-events-none" />
      </div>
      <h2 className="text-lg font-bold text-white tracking-tight">College Management System</h2>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">{message}</p>
    </div>
  );
};

export default Loader;
