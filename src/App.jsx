import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import HomePage from './pages/HomePage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import UpcomingCampsPage from './pages/UpcomingCampsPage.jsx';
import CompletedCampsPage from './pages/CompletedCampsPage.jsx';
import HospitalsPage from './pages/HospitalsPage.jsx';
import LocationsPage from './pages/LocationsPage.jsx';
import RegistrationStatusPage from './pages/RegistrationStatusPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import LoginPortalPage from './pages/LoginPortalPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import HospitalDashboard from './pages/HospitalDashboard.jsx';
import PatientDashboard from './pages/PatientDashboard.jsx';

function ProtectedRoute({ role, redirectTo, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }
  if (!user || user.role !== role) {
    return <Navigate to={redirectTo} replace />;
  }
  return children;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-slate-50">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/upcoming-camps" element={<UpcomingCampsPage />} />
                <Route path="/completed-camps" element={<CompletedCampsPage />} />
                <Route path="/hospitals" element={<HospitalsPage />} />
                <Route path="/locations" element={<LocationsPage />} />
                <Route path="/registration-status" element={<RegistrationStatusPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/login" element={<LoginPortalPage />} />
                <Route path="/admin/login" element={<Navigate to="/login?tab=admin" replace />} />
                <Route path="/hospital/login" element={<Navigate to="/login?tab=hospital" replace />} />
                <Route path="/patient/login" element={<Navigate to="/login?tab=patient" replace />} />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute role="admin" redirectTo="/login?tab=admin">
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/hospital"
                  element={
                    <ProtectedRoute role="hospital" redirectTo="/login?tab=hospital">
                      <HospitalDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient"
                  element={
                    <ProtectedRoute role="patient" redirectTo="/login?tab=patient">
                      <PatientDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
