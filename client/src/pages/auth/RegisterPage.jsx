import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getApiErrorMessage } from '../../api/client.js';

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[0-9]/, 'Include a number'),
  role: z.enum(['student', 'teacher']),
  rollNumber: z.string().optional(),
  department: z.string().optional(),
  semester: z.string().optional(),
});

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'student',
      rollNumber: '',
      department: 'Computer Science & Engineering',
      semester: '5',
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await registerUser({
        ...values,
        semester: values.semester ? Number(values.semester) : null,
      });
      toast.success('Account created!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Registration failed'));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-canvas">
      <div className="w-full max-w-lg rounded-2xl bg-surface border border-hairline shadow-sm p-8">
        <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 font-display font-bold text-xl mb-2">
          <GraduationCap className="h-6 w-6" aria-hidden="true" />
          <span>UniPortal</span>
        </div>
        <h1 className="text-3xl font-bold text-ink">Create Account</h1>
        <p className="text-sm text-ink-muted mt-1">Register as a student or faculty instructor.</p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-sm text-rose-700 dark:text-rose-300"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-1">
                Full Name
              </label>
              <input
                id="name"
                {...register('name')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
                placeholder="Priya Nair"
              />
              {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
            </div>

            <div>
              <label htmlFor="role" className="block text-sm font-medium mb-1">
                Role
              </label>
              <select
                id="role"
                {...register('role')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium mb-1">
              University Email
            </label>
            <input
              id="reg-email"
              type="email"
              {...register('email')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              placeholder="priya@uniportal.edu"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium mb-1">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              placeholder="Min 8 chars, 1 uppercase, 1 number"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="department" className="block text-sm font-medium mb-1">
                Department
              </label>
              <input
                id="department"
                {...register('department')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
            </div>

            {selectedRole === 'student' && (
              <>
                <div>
                  <label htmlFor="rollNumber" className="block text-sm font-medium mb-1">
                    Roll Number
                  </label>
                  <input
                    id="rollNumber"
                    {...register('rollNumber')}
                    className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
                    placeholder="CSE202699"
                  />
                </div>
                <div>
                  <label htmlFor="semester" className="block text-sm font-medium mb-1">
                    Semester
                  </label>
                  <input
                    id="semester"
                    type="number"
                    min="1"
                    max="12"
                    {...register('semester')}
                    className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-medium py-2.5 text-sm"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-muted">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-brand-600 dark:text-brand-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
