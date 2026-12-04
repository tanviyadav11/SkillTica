import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AppContext = createContext(null);
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const AppProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentRole, setCurrentRole] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [token, setToken] = useState(localStorage.getItem('skilltica_token'));
  const [isRestoring, setIsRestoring] = useState(true);

  const apiFetch = useCallback(async (path, options = {}, accessToken = token) => {
    const headers = { ...options.headers };
    if (!(options.body instanceof FormData) && options.body !== undefined) headers['Content-Type'] ||= 'application/json';
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    let response;
    try { response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, { ...options, headers }); }
    catch { throw new Error('Unable to reach the SkillTica API. Start the backend server and verify VITE_API_BASE_URL.'); }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
    return payload;
  }, [token]);

  // Data Normalization Layer
  const normalizeEmployeeData = (raw) => {
    const parse = (str) => {
      try { return (str && typeof str === 'string') ? JSON.parse(str) : (str || {}); } 
      catch { return {}; }
    };

    const personal = parse(raw.personal);
    const experience = parse(raw.experience);
    const behavioral = parse(raw.behavioral);

    return {
      ...raw,
      personal,
      experience,
      behavioral,
      profileCompletion: raw.completionPct || 0,
      department: experience.department || personal.department || 'Unassigned',
      currentRole: experience.currentRole || raw.currentRole || 'Employee',
      yearsExperience: parseInt(experience.years) || 0,
      riskLevel: raw.riskLevel || 'unknown',
      behavioralScore: raw.behavioralScore ?? null,
      skills: (Array.isArray(parse(raw.skills)) ? parse(raw.skills) : []).map(skill => typeof skill === 'string' ? skill : skill?.name).filter(Boolean),
      highPotential: (raw.score > 80 || raw.completionPct > 70),
      promotionReady: (parseInt(experience.years) >= 2 && raw.score > 75),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${raw.name || 'default'}`,
      roleFitScores: raw.roleFitScores || {}
    };
  };

  // Fetch HR data
  const fetchAllEmployees = async (accessToken = token) => {
    try {
      const data = await apiFetch('/admin/employees', {}, accessToken);
      
      const normalized = Array.isArray(data.employees) 
        ? data.employees.map(normalizeEmployeeData) 
        : (Array.isArray(data) ? data.map(normalizeEmployeeData) : []);

      setEmployees(normalized);
    } catch (e) {
      console.error('Fetch Employees Error:', e);
    }
  };

  // Restore session
  useEffect(() => {
    const restoreSession = async () => {
      const savedToken = localStorage.getItem('skilltica_token');
      const savedUser = localStorage.getItem('skilltica_user');
      try {
      if (savedToken && savedUser) {
        setToken(savedToken);
        try {
          const user = JSON.parse(savedUser);
          setCurrentRole(user.role);
          if (user.role === 'employee') {
            const profile = await apiFetch(`/profile/${user.id}`, {}, savedToken);
            setCurrentUser({ ...user, ...profile });
          } else {
            setCurrentUser(user);
            // Initial fetch if HR
            const empData = await apiFetch('/admin/employees', {}, savedToken);
            const normalized = Array.isArray(empData.employees) 
                ? empData.employees.map(normalizeEmployeeData) 
                : (Array.isArray(empData) ? empData.map(normalizeEmployeeData) : []);
            setEmployees(normalized);
          }
        } catch (e) {
          console.error('Session restoration failed', e);
          localStorage.removeItem('skilltica_token');
          localStorage.removeItem('skilltica_user');
          setToken(null);
          setCurrentRole(null);
          setCurrentUser(null);
        }
      }
      } finally { setIsRestoring(false); }
    };
    restoreSession();
  }, [apiFetch]);

  const login = async (email, password) => {
    try {
      const data = await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, null);
      
      setToken(data.token);
      setCurrentRole(data.user.role);
      localStorage.setItem('skilltica_token', data.token);
      localStorage.setItem('skilltica_user', JSON.stringify(data.user));
      
      if (data.user.role === 'employee') {
        const profile = await apiFetch(`/profile/${data.user.id}`, {}, data.token);
        setCurrentUser({ ...data.user, ...profile });
      } else {
        setCurrentUser(data.user);
        // Trigger initial fetch for HR
        fetchAllEmployees(data.token);
      }
      return { success: true, role: data.user.role };
    } catch (e) {
      return { error: e.message || 'Unable to connect to the server.' };
    }
  };

  const register = async (name, email, password) => {
    try {
      const data = await apiFetch('/auth/register', {
        method: 'POST', body: JSON.stringify({ name, email, password, role: 'employee' })
      }, null);
      setToken(data.token);
      setCurrentRole(data.user.role);
      localStorage.setItem('skilltica_token', data.token);
      localStorage.setItem('skilltica_user', JSON.stringify(data.user));
      const profile = await apiFetch(`/profile/${data.user.id}`, {}, data.token);
      setCurrentUser({ ...data.user, ...profile });
      return { success: true, role: data.user.role };
    } catch (e) {
      return { error: e.message || 'Unable to connect to the server.' };
    }
  };

  const updateProfileSection = async (section, data) => {
    if (!currentUser || currentRole !== 'employee') return;
    try {
      const resData = await apiFetch(`/profile/${currentUser.id}/${section}`, { method: 'POST', body: JSON.stringify(data) });
      
      if (resData.success) {
        const profile = await apiFetch(`/profile/${currentUser.id}`);
        setCurrentUser({ ...currentUser, ...profile });
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to update section', e);
      throw e;
    }
  };

  const logout = () => {
    setCurrentUser(null);
    setCurrentRole(null);
    setToken(null);
    localStorage.removeItem('skilltica_token');
    localStorage.removeItem('skilltica_user');
  };

  return (
    <AppContext.Provider value={{ 
      currentUser, currentRole, employees, token, isRestoring,
      login, register, logout, updateProfileSection, fetchAllEmployees, apiFetch 
    }}>
      {children}
    </AppContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => useContext(AppContext);
