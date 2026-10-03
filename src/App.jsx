import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
// import Chores from './pages/Chores';
// import Budget from './pages/Budget';
// import Calendar from './pages/Calendar';
// import Location from './pages/Location';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* <Route path="/chores" element={<Chores />} />
        <Route path="/budget" element={<Budget />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/location" element={<Location />} /> */}
        
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}