import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import MainLayout from './components/MainLayout';
import PrivateRoute from './components/PrivateRoute';
import NetworkBanner from './components/NetworkBanner';
import Login from './pages/Login';
import Register from './pages/Register';
import JoinFamily from './pages/JoinFamily';
import Dashboard from './pages/Dashboard';
import Chores from './pages/Chores';
import Budget from './pages/Budget';
import ChildBudget from './pages/ChildBudget';
import Calendar from './pages/Calendar';
import Location from './pages/Location';
import Health from './pages/Health';
import Profile from './pages/Profile';
import TermsPrivacy from './pages/TermsPrivacy';
import Compliance from './pages/Compliance';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <NetworkBanner />
          <BrowserRouter>
            <Routes>
              {/* Public Onboarding & Authentication Routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/join-family" element={<JoinFamily />} />

              {/* Public & Globally Accessible Legal & Compliance Routes */}
              <Route path="/terms-and-privacy" element={<TermsPrivacy />} />
              <Route path="/compliance" element={<Compliance />} />

              {/* Protected Application Routes Wrapped with Shell & Access Control */}
              <Route element={<PrivateRoute />}>
                <Route element={<MainLayout />}>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/chores" element={<Chores />} />
                  <Route path="/budget" element={<Budget />} />
                  <Route path="/budget/child" element={<ChildBudget />} />
                  <Route path="/calendar" element={<Calendar />} />
                  <Route path="/location" element={<Location />} />
                  <Route path="/health" element={<Health />} />
                  <Route path="/profile" element={<Profile />} />
                </Route>
              </Route>

              {/* Unmatched / Catch-All Route Fallback */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
