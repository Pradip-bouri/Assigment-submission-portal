import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authApi } from '../../api/auth.api.js';
import { getApiErrorMessage } from '../../api/client.js';

const schema = z.object({
  email: z.string().email('Valid email is required'),
});

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }) => {
    setError('');
    try {
      await authApi.forgotPassword(email);
      setSubmitted(true);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-canvas">
      <div className="w-full max-w-md rounded-2xl bg-surface border border-hairline p-8">
        <h1 className="text-3xl font-bold">Reset Password</h1>
        <p className="text-sm text-ink-muted mt-1">
          Enter your university email and we will send a password reset link.
        </p>

        {submitted ? (
          <div className="mt-6 rounded-lg bg-brand-50 dark:bg-brand-800/30 border border-brand-200 dark:border-brand-700 p-4 text-sm text-brand-800 dark:text-brand-200">
            If an account exists for that email, a reset link has been dispatched (check server logs in dev mode).
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="text-sm text-rose-600">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="fp-email" className="block text-sm font-medium mb-1">
                Email
              </label>
              <input
                id="fp-email"
                type="email"
                {...register('email')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium py-2.5 text-sm"
            >
              {isSubmitting ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="text-brand-600 dark:text-brand-400 hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
