import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';

// Genuinely lazy-loaded Doctor Panel so patient visitors do not download doctor portal code upfront
const DoctorPanelPage = lazy(() => import('./pages/DoctorPanelPage'));

function DoctorPanelFallback() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="bg-surface border border-outline-variant rounded-lg p-6 shadow-sm flex items-center gap-3">
        <span className="w-3 h-3 rounded-full bg-primary animate-ping" />
        <span className="font-label text-label-lg text-secondary">
          Loading Doctor Panel...
        </span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<DoctorPanelFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute allowedRoles={['patient']} />}>
              <Route path="/book" element={<BookAppointmentPage />} />
              <Route path="/appointments" element={<MyAppointmentsPage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
              <Route path="/doctor" element={<DoctorPanelPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
