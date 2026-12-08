import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function DoctorNavbar({
  specialization = 'Clinic',
  isAvailable = true,
  onToggleAvailability,
  toggling = false,
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-outline-variant bg-surface">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/doctor" className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-secondary text-on-secondary">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              stethoscope
            </span>
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-lg text-secondary leading-none">
              MediSlot
            </span>
            <span className="font-label text-label-sm text-outline">
              Doctor Panel · {specialization}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {onToggleAvailability && (
            <button
              type="button"
              disabled={toggling}
              onClick={onToggleAvailability}
              aria-pressed={isAvailable}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-label text-label-sm transition-colors duration-state-change disabled:opacity-60 ${
                isAvailable
                  ? 'bg-tertiary-container text-on-tertiary-container border-tertiary'
                  : 'bg-status-cancelled-bg text-status-cancelled-text border-outline-variant'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isAvailable ? 'bg-brand-mint' : 'bg-outline'
                }`}
              />
              <span>
                {toggling
                  ? 'Updating...'
                  : isAvailable
                  ? 'Available for Clinic'
                  : 'On Break'}
              </span>
            </button>
          )}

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
        </div>
      </div>
    </header>
  );
}
