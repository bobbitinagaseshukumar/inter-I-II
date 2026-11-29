import { useState, useEffect, useCallback, useRef } from 'react';
import { healthService } from '../services/api/healthService';

/**
 * Custom hook for live backend health status checking with retry, auto-cleanup, and refreshing.
 */
export const useHealthCheck = (autoCheck = true) => {
  const [status, setStatus] = useState('checking'); // 'checking' | 'online' | 'offline'
  const [healthData, setHealthData] = useState(null);
  const [error, setError] = useState(null);
  const [lastChecked, setLastChecked] = useState(null);
  const isMountedRef = useRef(true);

  const checkHealth = useCallback(async () => {
    if (!isMountedRef.current) return;
    setStatus('checking');
    setError(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const data = await healthService.getHealth(controller.signal);
      clearTimeout(timeoutId);
      if (isMountedRef.current) {
        setHealthData(data);
        setStatus('online');
        setLastChecked(new Date().toLocaleTimeString());
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (isMountedRef.current) {
        setStatus('offline');
        setError(err.message || 'Cannot reach Express backend service');
        setLastChecked(new Date().toLocaleTimeString());
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    if (autoCheck) {
      checkHealth();
    }
    return () => {
      isMountedRef.current = false;
    };
  }, [autoCheck, checkHealth]);

  return {
    status,
    isOnline: status === 'online',
    isOffline: status === 'offline',
    isChecking: status === 'checking',
    healthData,
    error,
    lastChecked,
    refresh: checkHealth,
  };
};

export default useHealthCheck;
