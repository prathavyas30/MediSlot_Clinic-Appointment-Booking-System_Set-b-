import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'PT';
}

export default function PatientNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `px-3.5 py-2 rounded-md text-label-lg font-label transition-colors duration-state-change ${
      isActive
        ? 'bg-primary-container text-on-primary-container'
        : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
    }`;

  return (
    <header className="sticky top-0 z-30 w-full border-b border-outline-variant bg-surface">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/book" className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-primary text-on-primary">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              medical_services
            </span>
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-lg text-secondary leading-none">
              MediSlot
            </span>
            <span className="font-label text-label-sm text-outline">
              Patient Portal
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-2" aria-label="Primary navigation">
          <NavLink to="/book" className={navLinkClass}>
            Book Appointment
          </NavLink>
          <NavLink to="/appointments" className={navLinkClass}>
            My Appointments
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-label-lg font-label text-error hover:bg-error-container hover:text-on-error-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              logout
            </span>
            <span>Logout</span>
          </button>
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 pl-3 pr-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-secondary text-on-secondary font-label text-label-sm">
              {getInitials(user?.name)}
            </span>
            <span className="font-label text-label-lg text-on-surface">
              {user?.name || 'Patient'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-outline-variant text-on-surface hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              menu
            </span>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="md:hidden border-t border-outline-variant bg-surface px-6 py-3 flex flex-col gap-1"
          aria-label="Mobile navigation"
        >
          <NavLink
            to="/book"
            onClick={() => setMobileOpen(false)}
            className={navLinkClass}
          >
            Book Appointment
          </NavLink>
          <NavLink
            to="/appointments"
            onClick={() => setMobileOpen(false)}
            className={navLinkClass}
          >
            My Appointments
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="text-left px-3.5 py-2 rounded-md text-label-lg font-label text-error hover:bg-error-container"
          >
            Logout
          </button>
        </nav>
      )}
    </header>
  );
}
