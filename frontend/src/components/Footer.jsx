import { Link } from 'react-router-dom';

export default function Footer({ portalLabel = 'Patient Portal', switchTo, switchLabel }) {
  return (
    <footer className="w-full border-t border-outline-variant bg-surface">
      <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <span className="font-label text-label-sm text-outline">
          MediSlot Multi-Speciality Clinic · {portalLabel}
        </span>
        {switchTo && switchLabel && (
          <Link
            to={switchTo}
            className="font-label text-label-sm text-secondary hover:text-primary hover:underline"
          >
            {switchLabel}
          </Link>
        )}
      </div>
    </footer>
  );
}
