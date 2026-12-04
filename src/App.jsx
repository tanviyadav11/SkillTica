import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Sidebar';
import Login from './pages/login.jsx';

// Employee pages
import EmployeeDashboard from './pages/employee/Dashboard';
import ProfileBuilder from './pages/employee/ProfileBuilder';
import InsightsPage from './pages/employee/Insights';
import SupportPage from './pages/employee/Support';
import CareerHub from './pages/employee/CareerHub';

import AICoach from './components/AICoach';

// HR pages
import HrDashboard from './pages/hr/Dashboard';
import Directory from './pages/hr/Directory';
import EmployeeProfile from './pages/hr/EmployeeProfile';
import Comparison from './pages/hr/Comparison';
import TeamBuilder from './pages/hr/TeamBuilder';
import Analytics from './pages/hr/Analytics';
import Alerts from './pages/hr/Alerts';

const AppLayout = ({ children }) => (
  <div className="app-container">
    <Sidebar />
    <main className="main-content">{children}</main>
    <AICoach />
  </div>
);


const ProtectedRoute = ({ role, children }) => {
  const { currentUser, currentRole, isRestoring } = useApp();
  if (isRestoring) return <div className="page-wrapper" role="status">Restoring your session…</div>;
  if (!currentUser) return <Navigate to="/login" replace />;
  if (role && currentRole !== role) {
    return <Navigate to={currentRole === 'hr' ? '/hr/dashboard' : '/employee/dashboard'} replace />;
  }
  return children;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Navigate to="/login" replace />} />
    <Route path="/login" element={<Login />} />

    {/* Employee Routes */}
    <Route path="/employee/dashboard" element={<ProtectedRoute role="employee"><AppLayout><EmployeeDashboard /></AppLayout></ProtectedRoute>} />
    <Route path="/employee/career" element={<ProtectedRoute role="employee"><AppLayout><CareerHub /></AppLayout></ProtectedRoute>} />
    <Route path="/employee/profile" element={<ProtectedRoute role="employee"><AppLayout><ProfileBuilder /></AppLayout></ProtectedRoute>} />
    <Route path="/employee/insights" element={<ProtectedRoute role="employee"><AppLayout><InsightsPage /></AppLayout></ProtectedRoute>} />
    <Route path="/employee/support" element={<ProtectedRoute role="employee"><AppLayout><SupportPage /></AppLayout></ProtectedRoute>} />
    <Route path="/employee" element={<Navigate to="/employee/dashboard" replace />} />

    {/* HR Routes */}
    <Route path="/hr/dashboard" element={<ProtectedRoute role="hr"><AppLayout><HrDashboard /></AppLayout></ProtectedRoute>} />
    <Route path="/hr/directory" element={<ProtectedRoute role="hr"><AppLayout><Directory /></AppLayout></ProtectedRoute>} />
    <Route path="/hr/employee/:id" element={<ProtectedRoute role="hr"><AppLayout><EmployeeProfile /></AppLayout></ProtectedRoute>} />
    <Route path="/hr/comparison" element={<ProtectedRoute role="hr"><AppLayout><Comparison /></AppLayout></ProtectedRoute>} />
    <Route path="/hr/team-builder" element={<ProtectedRoute role="hr"><AppLayout><TeamBuilder /></AppLayout></ProtectedRoute>} />
    <Route path="/hr/analytics" element={<ProtectedRoute role="hr"><AppLayout><Analytics /></AppLayout></ProtectedRoute>} />
    <Route path="/hr/alerts" element={<ProtectedRoute role="hr"><AppLayout><Alerts /></AppLayout></ProtectedRoute>} />
    <Route path="/hr" element={<Navigate to="/hr/dashboard" replace />} />
  </Routes>
);

function App() {
  return (
    <AppProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AppProvider>
  );
}

export default App;
