import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router';
import { Button } from './components/ui/button';
import { Home, BarChart2, FileText, Settings, Euro, CalendarDays, CalendarRange, Receipt, Loader2 } from 'lucide-react';
import NavDropdown from './components/NavDropdown';
import ThemeToggle from './components/ThemeToggle';
import Footer from './components/Footer';
import RequireAuth from './components/RequireAuth';
import RequireAdmin from './components/RequireAdmin';
import UserMenu from './components/UserMenu';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import { Users } from 'lucide-react';

const HomePage = lazy(() => import('./pages/Home'));
const MeterList = lazy(() => import('./pages/MeterList'));
const MeterDetail = lazy(() => import('./pages/MeterDetail'));
const MeterForm = lazy(() => import('./pages/MeterForm'));
const AddReading = lazy(() => import('./pages/AddReading'));
const TariffForm = lazy(() => import('./pages/TariffForm'));
const TariffList = lazy(() => import('./pages/TariffList'));
const AdvancePaymentList = lazy(() => import('./pages/AdvancePaymentList'));
const AdvancePaymentForm = lazy(() => import('./pages/AdvancePaymentForm'));
const YearsOverview = lazy(() => import('./pages/YearsOverview'));
const YearDetail = lazy(() => import('./pages/YearDetail'));
const CustomRange = lazy(() => import('./pages/CustomRange'));
const BackupRestore = lazy(() => import('./pages/BackupRestore'));
const Login = lazy(() => import('./pages/Login'));
const Profile = lazy(() => import('./pages/Profile'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));

const PageLoader: React.FC = () => (
  <div
    className="flex min-h-40 items-center justify-center gap-2 p-8 text-sm text-muted-foreground"
    role="status"
  >
    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
    <span>Seite wird geladen …</span>
  </div>
);

// Layout of the protected part of the app: header with navigation, the
// routed pages and the footer. Rendered inside <RequireAuth> so every
// business page requires an authenticated session.
const ProtectedLayout: React.FC = () => {
  const { user } = useAuth();
  return (
  <div className="min-h-screen bg-background">
    <header className="border-b">
      <div className="container mx-auto px-4 py-4">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <BarChart2 className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Home Energy Usage Tracker</h1>
          </div>
          <nav className="flex gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm" className="gap-2">
                <Home className="h-4 w-4" />
                Home
              </Button>
            </Link>
            <Link to="/years-overview">
              <Button variant="ghost" size="sm" className="gap-2">
                <CalendarDays className="h-4 w-4" />
                Jahresübersicht
              </Button>
            </Link>
            <Link to="/custom-range">
              <Button variant="ghost" size="sm" className="gap-2">
                <CalendarRange className="h-4 w-4" />
                Zeitraum
              </Button>
            </Link>
            <NavDropdown
              label="Erfassung"
              items={[
                { to: '/readings/new', label: 'Zählerstände', icon: <FileText className="h-4 w-4" /> },
              ]}
            />
            <NavDropdown
              label="Verwaltung"
              items={[
                { to: '/tariffs', label: 'Tarife', icon: <Euro className="h-4 w-4" /> },
                { to: '/advance-payments', label: 'Abschläge', icon: <Receipt className="h-4 w-4" /> },
                { to: '/meters', label: 'Zähler', icon: <Settings className="h-4 w-4" /> },
                ...(user?.role === 'admin'
                  ? [{ to: '/admin/users', label: 'Benutzer', icon: <Users className="h-4 w-4" /> }]
                  : []),
              ]}
            />
            <ThemeToggle />
            <UserMenu />
          </nav>
        </div>
      </div>
    </header>

    <main>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/meters" element={<MeterList />} />
          <Route path="/meters/new" element={<MeterForm />} />
          <Route path="/meters/:id" element={<MeterDetail />} />
          <Route path="/readings/new" element={<AddReading />} />
          <Route path="/tariffs" element={<TariffList />} />
          <Route path="/tariffs/new" element={<TariffForm />} />
          <Route path="/advance-payments" element={<AdvancePaymentList />} />
          <Route path="/advance-payments/new" element={<AdvancePaymentForm />} />
          <Route path="/years-overview" element={<YearsOverview />} />
          <Route path="/years/:year" element={<YearDetail />} />
          <Route path="/custom-range" element={<CustomRange />} />
          <Route path="/backup-restore" element={<BackupRestore />} />
          <Route path="/profile" element={<Profile />} />
          <Route
            path="/admin/users"
            element={
              <RequireAdmin>
                <AdminUsers />
              </RequireAdmin>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </main>

    <Footer />
  </div>
  );
};

const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="*"
              element={
                <RequireAuth>
                  <ProtectedLayout />
                </RequireAuth>
              }
            />
          </Routes>
        </Suspense>
      </AuthProvider>
    </Router>
  );
};

export default App;