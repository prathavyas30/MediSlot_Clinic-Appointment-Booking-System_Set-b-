import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/Footer';

export default function LoginPage() {
  const { isAuthenticated, user, login, register } = useAuth();
  const navigate = useNavigate();

  const [roleTab, setRoleTab] = useState('patient');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAuthenticated) {
    return <Navigate to={user?.role === 'doctor' ? '/doctor' : '/book'} replace />;
  }

  const handleRoleSelect = (role) => {
    setRoleTab(role);
    setErrorMsg('');
    if (role === 'doctor') {
      setIsRegisterMode(false);
    }
  };

  const handleToggleMode = () => {
    setErrorMsg('');
    setIsRegisterMode((prev) => {
      const next = !prev;
      if (next) {
        setRoleTab('patient');
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      let loggedInUser;
      if (isRegisterMode) {
        loggedInUser = await register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
        });
      } else {
        loggedInUser = await login(email.trim(), password);
      }

      if (loggedInUser.role === 'doctor') {
        navigate('/doctor', { replace: true });
      } else {
        navigate('/book', { replace: true });
      }
    } catch (err) {
      const serverData = err?.response?.data;
      const detailText = Array.isArray(serverData?.details)
        ? serverData.details.join(' · ')
        : '';
      setErrorMsg(
        detailText ||
          serverData?.message ||
          'Authentication failed. Please check your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-on-background">
      {/* Top Minimal Brand Header */}
      <header className="w-full border-b border-outline-variant bg-surface">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/login" className="flex items-center gap-2.5 rounded-md">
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
                Multi-Speciality Clinic
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleRoleSelect('patient')}
              className={`px-3.5 py-2 rounded-md text-label-lg font-label transition-colors duration-state-change ${
                roleTab === 'patient'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
              }`}
            >
              Patient Sign-In
            </button>
            <button
              type="button"
              onClick={() => handleRoleSelect('doctor')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md font-label text-label-lg transition-colors duration-state-change ${
                roleTab === 'doctor'
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-secondary-container text-on-secondary-container hover:bg-secondary hover:text-on-secondary'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                stethoscope
              </span>
              <span>Doctor Portal</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Auth Split Layout */}
      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
          {/* Left Column: Healthcare Illustration & Clinic Highlights */}
          <section className="lg:col-span-6 bg-surface-container-low p-8 lg:p-10 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-outline-variant">
            <div className="flex flex-col gap-3">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-primary-container text-on-primary-container">
                <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                  verified_user
                </span>
                <span className="font-label text-label-sm">
                  Trusted Clinic Scheduling
                </span>
              </div>
              <h1 className="font-headline text-display-md-mobile lg:text-display-md text-secondary">
                Care that fits your schedule.
              </h1>
              <p className="font-body text-body-lg text-on-surface-variant">
                Book in-person clinic visits or secure video consultations across five medical specialities in under a minute.
              </p>
            </div>

            <div className="bg-surface rounded-lg border border-outline-variant p-3 shadow-sm">
              <img
                src="/images/login_healthcare_illustration.jpg"
                alt="Physician and patient using MediSlot digital appointment booking"
                className="w-full aspect-[4/3] object-cover rounded-md"
              />
            </div>

            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-lg text-primary tabular-nums">
                  5+
                </span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Specialists
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-lg text-primary tabular-nums">
                  20%
                </span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Video Savings
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-lg text-primary tabular-nums">
                  30m
                </span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Slot Precision
                </span>
              </div>
            </div>
          </section>

          {/* Right Column: Login / Register Form */}
          <section className="lg:col-span-6 p-8 lg:p-10 flex flex-col justify-center gap-6">
            <div className="flex flex-col gap-1.5">
              <h2 className="font-headline text-headline-lg text-on-surface">
                {isRegisterMode ? 'Create your patient account' : 'Welcome back'}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                {isRegisterMode
                  ? 'Register once to book clinic visits and track your appointments.'
                  : 'Sign in to manage your clinic visits, video consultations, and schedules.'}
              </p>
            </div>

            {/* Role Switcher */}
            <div
              className="grid grid-cols-2 gap-2 p-1 rounded-md bg-surface-container-low border border-outline-variant"
              role="tablist"
              aria-label="Account role"
            >
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'patient'}
                onClick={() => handleRoleSelect('patient')}
                className={`px-3 py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                  roleTab === 'patient'
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Patient
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'doctor'}
                onClick={() => handleRoleSelect('doctor')}
                className={`px-3 py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                  roleTab === 'doctor'
                    ? 'bg-surface text-secondary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Doctor
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-md bg-error-container border border-error text-on-error-container font-body text-body-md flex items-start gap-2"
              >
                <span className="material-symbols-outlined text-title-md mt-0.5" aria-hidden="true">
                  error
                </span>
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {isRegisterMode && (
                <>
                  <label className="flex flex-col gap-1.5 w-full">
                    <span className="font-label text-label-lg text-on-surface">
                      Full name
                    </span>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined absolute left-3.5 text-outline text-title-md pointer-events-none"
                      >
                        person
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full rounded-md border-outline-variant bg-surface pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5 w-full">
                    <span className="font-label text-label-lg text-on-surface">
                      Phone number (10 digits)
                    </span>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined absolute left-3.5 text-outline text-title-md pointer-events-none"
                      >
                        call
                      </span>
                      <input
                        type="tel"
                        required
                        pattern="\d{10}"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full rounded-md border-outline-variant bg-surface pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change tabular-nums"
                      />
                    </div>
                  </label>
                </>
              )}

              <label className="flex flex-col gap-1.5 w-full">
                <span className="font-label text-label-lg text-on-surface">
                  Email address
                </span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined absolute left-3.5 text-outline text-title-md pointer-events-none"
                  >
                    mail
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      roleTab === 'doctor' ? 'doctor@medislot.org' : 'you@medislot.org'
                    }
                    inputMode="email"
                    className="w-full rounded-md border-outline-variant bg-surface pl-10 pr-3.5 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5 w-full">
                <span className="font-label text-label-lg text-on-surface">
                  Password
                </span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined absolute left-3.5 text-outline text-title-md pointer-events-none"
                  >
                    lock
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-md border-outline-variant bg-surface pl-10 pr-11 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-container transition-colors duration-state-change"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 text-outline hover:text-on-surface p-1 rounded-sm"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:bg-secondary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Please wait...'
                    : isRegisterMode
                    ? 'Create Account'
                    : 'Sign In to MediSlot'}
                </span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </form>

            {roleTab === 'patient' && (
              <div className="pt-4 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-body-md text-on-surface-variant">
                  {isRegisterMode
                    ? 'Already have a MediSlot account?'
                    : 'New to MediSlot Clinic?'}
                </span>
                <button
                  type="button"
                  onClick={handleToggleMode}
                  className="font-label text-label-lg text-primary hover:text-secondary hover:underline transition-colors duration-state-change"
                >
                  {isRegisterMode ? 'Sign in instead' : 'Create an account'}
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer portalLabel="HIPAA-ready clinic scheduling" />
    </div>
  );
}
