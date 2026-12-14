import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { BookOpenCheck, GraduationCap, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getApiErrorMessage } from '../../api/client.js';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const from = location.state?.from?.pathname || '/dashboard';

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await login(values);
      toast.success('Welcome back!');
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Unable to sign in'));
    }
  };

  const fillDemo = (email) => {
    setValue('email', email);
    setValue('password', 'Password123!');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-canvas text-ink">
      {/* Left University Editorial Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-brand-700 text-[#F6F4EF] p-12 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>Department of Software Engineering</span>
          </div>
          <h2 className="mt-8 font-display text-4xl font-semibold leading-tight">
            Academic Coursework &amp; Evaluation Registry
          </h2>
          <p className="mt-4 text-sm text-[#D5EBE6] leading-relaxed max-w-md">
            Submit versioned lab deliverables, review rubric feedback, and track semester progress
            across all enrolled engineering courses.
          </p>
        </div>

        <div className="relative z-10 space-y-4 border-t border-white/15 pt-6 text-xs text-[#D5EBE6]">
          <div className="flex items-center gap-3">
            <BookOpenCheck className="h-4 w-4 text-[#F9E7CD] shrink-0" />
            <span>Versioned submissions with cryptographic receipt verification</span>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#F9E7CD] shrink-0" />
            <span>Authorized private storage &amp; immutable grading audit logs</span>
          </div>
        </div>
      </div>

      {/* Right Sign-in Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl bg-surface border border-hairline shadow-sm p-8">
          <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-display font-bold text-xl mb-3 lg:hidden">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
            <span>UniPortal</span>
          </div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Portal Sign In
          </p>
          <h1 className="mt-1 text-3xl font-bold text-ink">Sign in</h1>
          <p className="text-sm text-ink-muted mt-1">
            Access your courses, assignments, and published grades.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-sm text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1">
                University Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register('email')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-500"
                placeholder="student01@uniportal.edu"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="password" className="block text-sm font-medium">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-500"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium py-2.5 text-sm transition-colors"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-hairline">
            <p className="text-xs font-mono text-ink-muted mb-2">
              Quick Demo Fill (Password: Password123!):
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemo('student01@uniportal.edu')}
                className="text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-800/40 dark:hover:text-brand-200 font-medium transition-colors"
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => fillDemo('vikram.rao@uniportal.edu')}
                className="text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-800/40 dark:hover:text-brand-200 font-medium transition-colors"
              >
                Teacher
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@uniportal.edu')}
                className="text-xs px-3 py-1.5 rounded-md bg-muted hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-800/40 dark:hover:text-brand-200 font-medium transition-colors"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-ink-muted">
            New to UniPortal?{' '}
            <Link
              to="/register"
              className="font-medium text-brand-600 dark:text-brand-400 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
