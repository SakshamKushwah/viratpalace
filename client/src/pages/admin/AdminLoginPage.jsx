import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Landmark, Lock } from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';

export default function AdminLoginPage() {
  useDocumentMeta({
    title: 'Owner Sign In',
    description: 'Private owner management sign-in for Virat Palace.',
  });

  const { isAuthenticated, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isLoading && isAuthenticated) {
    const target = location.state?.from || '/admin';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Please enter both your owner email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(cleanEmail, password);
      const target = location.state?.from || '/admin';
      navigate(target, { replace: true });
    } catch (err) {
      setErrorMessage(
        err?.message || 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-light-surface text-light-on-surface flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md flex flex-col gap-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 self-start font-label text-label-lg text-light-primary hover:text-gold-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Return to Virat Palace Website</span>
        </Link>

        <section className="bg-light-surface-container rounded-xl border border-light-outline-variant overflow-hidden shadow-ambient">
          <div className="bg-light-primary text-pure-white px-6 py-8 text-center flex flex-col items-center gap-3 border-b border-champagne-gold/50">
            <div className="w-12 h-12 rounded-md bg-light-primary-container border border-champagne-gold flex items-center justify-center">
              <Landmark className="w-6 h-6 text-champagne-gold" aria-hidden="true" />
            </div>
            <span className="font-label text-label-sm text-champagne-gold uppercase tracking-widest">
              Authorized Owner Access Only
            </span>
            <h1 className="font-display text-headline-md text-pure-white">
              Virat Palace Admin
            </h1>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-6 sm:p-8 flex flex-col gap-5"
          >
            {errorMessage ? (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 flex items-start gap-2.5 text-status-booked"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-body text-body-md">{errorMessage}</span>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="owner-email"
                className="font-label text-label-lg text-light-on-surface"
              >
                Owner Email Address
              </label>
              <input
                id="owner-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your owner email"
                className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="owner-password"
                className="font-label text-label-lg text-light-on-surface"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="owner-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md text-light-on-surface-variant hover:text-light-primary inline-flex items-center justify-center cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon={Lock}
              disabled={submitting}
              className="w-full mt-1"
            >
              {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
            </Button>

            <p className="font-body text-body-md text-light-on-surface-variant text-center">
              Protected via HTTP-only secure session cookies. Public registration
              is disabled.
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
