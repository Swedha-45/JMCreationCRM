import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

// Auth Pages
const Login = lazy(() => import('./pages/Login'));
const Unauthorized = lazy(() => import('./pages/Unauthorized'));

// Client Dashboard
const ClientDashboard = lazy(() => import('./pages/client/ClientDashboard'));

// Core Workspace
const Overview = lazy(() => import('./pages/core/Overview'));
const InboxAlerts = lazy(() => import('./pages/core/InboxAlerts'));
const PersonalTodo = lazy(() => import('./pages/core/PersonalTodo'));
const Analytics = lazy(() => import('./pages/core/Analytics'));

// Communication Hub
const Calendar = lazy(() => import('./pages/communication/Calendar'));
const Messaging = lazy(() => import('./pages/communication/Messaging'));
const Calls = lazy(() => import('./pages/communication/Calls'));
const VideoMeetings = lazy(() => import('./pages/communication/VideoMeetings'));

// HR & Team
const Attendance = lazy(() => import('./pages/hr/Attendance'));
const HRDirectory = lazy(() => import('./pages/hr/HRDirectory'));
const InternshipHub = lazy(() => import('./pages/hr/InternshipHub'));

// Projects & Ops
const ProjectProgress = lazy(() => import('./pages/projects/ProjectProgress'));
const ProjectTracking = lazy(() => import('./pages/projects/ProjectTracking'));

// Support & Ops
const Tickets = lazy(() => import('./pages/support/Tickets'));
const Contracts = lazy(() => import('./pages/support/Contracts'));
const ClientPortal = lazy(() => import('./pages/support/ClientPortal'));

// Finance & Accounts
const AccountsDashboard = lazy(() => import('./pages/accounts/AccountsDashboard'));
const InvoicesLedger = lazy(() => import('./pages/accounts/InvoicesLedger'));
const InvoiceApproval = lazy(() => import('./pages/accounts/InvoiceApproval'));
const Payments = lazy(() => import('./pages/accounts/Payments'));
const ClientLedgers = lazy(() => import('./pages/accounts/ClientLedgers'));
const GSTReports = lazy(() => import('./pages/accounts/GSTReports'));
const SalaryPayroll = lazy(() => import('./pages/accounts/SalaryPayroll'));
const Expenses = lazy(() => import('./pages/accounts/Expenses'));

// System
const MyProfile = lazy(() => import('./pages/system/MyProfile'));

const PageLoader = () => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
  </div>
);

// Smart Root Redirect based on user role
const RootRedirect = () => {
  const { user } = useAuth();
  if (user?.role === 'client') {
    return <Navigate to="/my-portal" replace />;
  }
  if (user?.role === 'accountant') {
    return <Navigate to="/accounts" replace />;
  }
  return <Navigate to="/overview" replace />;
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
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

              {/* Profile (Accessible by all authenticated roles including Accountant) */}
              <Route element={<ProtectedRoute allowedRoles={['director', 'employee', 'intern', 'client', 'accountant']} />}>
                <Route path="/profile" element={<MyProfile />} />
              </Route>

              {/* Messaging Hub (Blocked for Accountant; accessible by Director, Employee, Intern & Client) */}
              <Route element={<ProtectedRoute allowedRoles={['director', 'employee', 'intern', 'client']} />}>
                <Route path="/messaging" element={<Messaging />} />
              </Route>

              {/* Finance & Accounts Module (Strictly Director & Accountant ONLY) */}
              <Route element={<ProtectedRoute allowedRoles={['director', 'accountant']} />}>
                <Route path="/accounts" element={<AccountsDashboard />} />
                <Route path="/accounts/invoices" element={<InvoicesLedger />} />
                <Route path="/accounts/payments" element={<Payments />} />
                <Route path="/accounts/salary" element={<SalaryPayroll />} />
                <Route path="/accounts/expenses" element={<Expenses />} />
                <Route path="/accounts/ledgers" element={<ClientLedgers />} />
                <Route path="/accounts/gst" element={<GSTReports />} />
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
                <Route path="/accounts/approvals" element={<InvoiceApproval />} />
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
          </Suspense>
      </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
