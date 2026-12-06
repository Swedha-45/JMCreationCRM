import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

// Auth Pages
import Login from './pages/Login';
import Unauthorized from './pages/Unauthorized';

// Client Dashboard
import ClientDashboard from './pages/client/ClientDashboard';

// Core Workspace
import Overview from './pages/core/Overview';
import InboxAlerts from './pages/core/InboxAlerts';
import PersonalTodo from './pages/core/PersonalTodo';
import Analytics from './pages/core/Analytics';

// Communication Hub
import Calendar from './pages/communication/Calendar';
import Messaging from './pages/communication/Messaging';
import Calls from './pages/communication/Calls';
import VideoMeetings from './pages/communication/VideoMeetings';

// HR & Team
import Attendance from './pages/hr/Attendance';
import HRDirectory from './pages/hr/HRDirectory';
import InternshipHub from './pages/hr/InternshipHub';

// Projects & Ops
import ProjectProgress from './pages/projects/ProjectProgress';
import ProjectTracking from './pages/projects/ProjectTracking';


// Support & Finance
import Tickets from './pages/support/Tickets';
import Contracts from './pages/support/Contracts';
import ClientPortal from './pages/support/ClientPortal';

// System
import MyProfile from './pages/system/MyProfile';

// Smart Root Redirect based on user role
const RootRedirect = () => {
  const { user } = useAuth();
  if (user?.role === 'client') {
    return <Navigate to="/my-portal" replace />;
  }
  return <Navigate to="/overview" replace />;
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Navigate to="/login" replace />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Protected Area: Enforces authentication before mounting Layout and Sidebar */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              {/* Project Tracking / Client Portal Route (Accessible by Client and Director) */}
              <Route path="/my-portal" element={<ProtectedRoute allowedRoles={['client', 'director']}><ClientDashboard /></ProtectedRoute>} />

              {/* Shared Communication & Profile (Accessible by Director, Employee, Intern & Client) */}
              <Route element={<ProtectedRoute allowedRoles={['director', 'employee', 'intern', 'client']} />}>
                <Route path="/messaging" element={<Messaging />} />
                <Route path="/profile" element={<MyProfile />} />
              </Route>

              {/* Director, Employee & Intern Routes */}
              <Route element={<ProtectedRoute allowedRoles={['director', 'employee', 'intern']} />}>
                <Route path="/overview" element={<Overview />} />
                <Route path="/inbox" element={<InboxAlerts />} />
                <Route path="/todo" element={<PersonalTodo />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/projects" element={<ProjectProgress />} />
                <Route path="/project-tracking" element={<ProjectTracking />} />
                <Route path="/video" element={<VideoMeetings />} />
                <Route path="/video/:roomCode" element={<VideoMeetings />} />
                <Route path="/tickets" element={<Tickets />} />
              </Route>

              {/* Director, Employee & Intern: Internship Hub (Interns only view self; Employees & Directors view intern details) */}
              <Route element={<ProtectedRoute allowedRoles={['director', 'employee', 'intern']} />}>
                <Route path="/internships" element={<InternshipHub />} />
              </Route>

              {/* Director ONLY Routes */}
              <Route element={<ProtectedRoute allowedRoles={['director']} />}>
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/calls" element={<Calls />} />
                <Route path="/attendance" element={<Attendance />} />
                <Route path="/hr" element={<HRDirectory />} />
                <Route path="/contracts" element={<Contracts />} />
                <Route path="/client-portal" element={<ClientPortal />} />
              </Route>

              {/* Default Redirect */}
              <Route path="/" element={<RootRedirect />} />
            </Route>
          </Route>

          {/* Catch-all Fallback */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
