import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

// טעינת נתונים מהשרת עם רענון
export function useData(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { setData(await api(path)); setError(null); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

// טופס עם שליחה ושגיאה
export function useSubmit(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (...args) => {
    setBusy(true); setError(null);
    try { return await fn(...args); }
    catch (e) { setError(e.message); return undefined; }
    finally { setBusy(false); }
  };
  return { run, busy, error, setError };
}
