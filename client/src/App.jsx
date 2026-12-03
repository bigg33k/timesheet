import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import TimeEntries from './pages/TimeEntries';
import Clients from './pages/Clients';
import Invoices from './pages/Invoices';
import Backup from './pages/Backup';

function Nav() {
  const link = 'px-4 py-2 text-sm font-medium rounded transition-colors';
  const active = 'bg-blue-700 text-white';
  const inactive = 'text-blue-100 hover:bg-blue-700 hover:text-white';
  return (
    <nav className="bg-blue-800 text-white px-6 py-3 flex items-center gap-6 shadow-md">
      <span className="font-bold text-lg mr-4">Timesheet</span>
      <NavLink to="/" end className={({ isActive }) => `${link} ${isActive ? active : inactive}`}>Dashboard</NavLink>
      <NavLink to="/time-entries" className={({ isActive }) => `${link} ${isActive ? active : inactive}`}>Time Entries</NavLink>
      <NavLink to="/invoices" className={({ isActive }) => `${link} ${isActive ? active : inactive}`}>Invoices</NavLink>
      <NavLink to="/clients" className={({ isActive }) => `${link} ${isActive ? active : inactive}`}>Clients</NavLink>
      <NavLink to="/backup" className={({ isActive }) => `${link} ${isActive ? active : inactive}`}>Backup</NavLink>
    </nav>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <Nav />
        <main className="flex-1 p-6 max-w-7xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/time-entries" element={<TimeEntries />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/backup" element={<Backup />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
