import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { authApi } from '../../api/auth.api.js';
import { getApiErrorMessage } from '../../api/client.js';

const schema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[0-9]/, 'Include a number'),
});

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { token: searchParams.get('token') || '', password: '' },
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      await authApi.resetPassword(values);
      toast.success('Password updated! Please sign in.');
      navigate('/login');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-canvas">
      <div className="w-full max-w-md rounded-2xl bg-surface border border-hairline p-8">
        <h1 className="text-3xl font-bold">Choose New Password</h1>
        {error && (
          <div role="alert" className="mt-4 text-sm text-rose-600">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="rp-token" className="block text-sm font-medium mb-1">
              Reset Token
            </label>
            <input
              id="rp-token"
              {...register('token')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
            />
            {errors.token && <p className="mt-1 text-xs text-rose-600">{errors.token.message}</p>}
          </div>
          <div>
            <label htmlFor="rp-password" className="block text-sm font-medium mb-1">
              New Password
            </label>
            <input
              id="rp-password"
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium py-2.5 text-sm"
          >
            {isSubmitting ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="text-brand-600 dark:text-brand-400 hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
