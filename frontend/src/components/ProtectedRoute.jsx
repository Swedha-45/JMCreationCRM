import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="text-primary p-10 flex items-center justify-center h-screen bg-background">
        Loading security layer...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Lock down: Clients and Accountants are redirected strictly to their dedicated portals
    if (user.role === 'client') {
      return <Navigate to="/my-portal" replace />;
    }
    if (user.role === 'accountant') {
      return <Navigate to="/accounts" replace />;
    }
    return <Navigate to="/unauthorized" replace />;
  }

  return children ? children : <Outlet />;
};

export default ProtectedRoute;
