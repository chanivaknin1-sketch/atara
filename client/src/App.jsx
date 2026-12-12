import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api, getToken, setToken } from './api.js';
import { AuthContext, ToastContext } from './hooks.js';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Appointments from './pages/Appointments.jsx';
import Wigs from './pages/Wigs.jsx';
import Customers from './pages/Customers.jsx';
import Inventory from './pages/Inventory.jsx';
import Payments from './pages/Payments.jsx';
import Reports from './pages/Reports.jsx';
import Team from './pages/Team.jsx';
import WigMaker from './pages/WigMaker.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me').then(setUser).catch(() => setToken(null)).finally(() => setChecking(false));
  }, []);

  const logout = useCallback(() => { setToken(null); setUser(null); }, []);
  useEffect(() => {
    window.addEventListener('atara:logout', logout);
    return () => window.removeEventListener('atara:logout', logout);
  }, [logout]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => setToast(null), 3200);
  }, []);

  const login = (token, u) => { setToken(token); window.history.replaceState(null, '', '/'); setUser(u); };

  if (checking) return null;

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      <ToastContext.Provider value={showToast}>
        {!user ? <Login /> : user.role === 'WIGMAKER' ? <WigMaker /> : (
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="appointments" element={<Appointments />} />
              <Route path="wigs" element={<Wigs />} />
              <Route path="customers" element={<Customers />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="payments" element={<Payments />} />
              {user.role === 'MANAGER' && <Route path="reports" element={<Reports />} />}
              {user.role === 'MANAGER' && <Route path="team" element={<Team />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        )}
        {toast && <div className="toast" role="status">{toast}</div>}
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
