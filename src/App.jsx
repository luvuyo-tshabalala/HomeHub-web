import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import MainLayout from './components/MainLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import JoinFamily from './pages/JoinFamily';
import Dashboard from './pages/Dashboard';
import Chores from './pages/Chores';
import Budget from './pages/budget';
import ChildBudget from './pages/ChildBudget';
import Calendar from './pages/Calendar';
import Location from './pages/location';
import Profile from './pages/Profile';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Standalone Authentication & Onboarding Routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/join-family" element={<JoinFamily />} />

              {/* Main Application Routes wrapped with Universal Layout Shell */}
              <Route element={<MainLayout />}>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/chores" element={<Chores />} />
                <Route path="/budget" element={<Budget />} />
                <Route path="/budget/child" element={<ChildBudget />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/location" element={<Location />} />
                <Route path="/profile" element={<Profile />} />
              </Route>

              {/* Catch-all Fallback */}
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Chores from './pages/Chores';
import Budget from './pages/Budget';
import Calendar from './pages/Calendar';
import Location from './pages/Location';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/chores" element={<Chores />} />
          <Route path="/budget" element={<Budget />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/location" element={<Location />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}