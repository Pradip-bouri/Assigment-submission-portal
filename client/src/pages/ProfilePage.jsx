import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../api/auth.api.js';
import { getApiErrorMessage } from '../api/client.js';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  rollNumber: z.string().max(40).optional(),
  department: z.string().max(80).optional(),
  semester: z.string().optional(),
});

export function ProfilePage() {
  const { user, updateUser } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      rollNumber: user?.rollNumber || '',
      department: user?.department || '',
      semester: user?.semester ? String(user.semester) : '',
    },
  });

  const onSubmit = async (values) => {
    try {
      const res = await authApi.updateProfile({
        name: values.name,
        rollNumber: values.rollNumber,
        department: values.department,
        semester: values.semester ? Number(values.semester) : null,
      });
      updateUser(res.user);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">Account</p>
        <h1 className="text-3xl font-bold mt-0.5">Profile Settings</h1>
        <p className="text-sm text-ink-muted mt-1">Manage your university profile details.</p>
      </div>

      <div className="rounded-xl bg-surface border border-hairline p-6">
        <div className="flex items-center gap-4 pb-6 border-b border-hairline">
          <div className="h-14 w-14 rounded-full bg-brand-600 text-white flex items-center justify-center text-xl font-display font-bold">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-lg">{user?.name}</p>
            <p className="text-sm text-ink-muted">
              {user?.email} • <span className="capitalize font-mono text-xs">{user?.role}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              {...register('name')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prof-roll" className="block text-sm font-medium mb-1">
                Roll Number
              </label>
              <input
                id="prof-roll"
                {...register('rollNumber')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="prof-dept" className="block text-sm font-medium mb-1">
                Department
              </label>
              <input
                id="prof-dept"
                {...register('department')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-sem" className="block text-sm font-medium mb-1">
                Semester
              </label>
              <input
                id="prof-sem"
                type="number"
                min="1"
                max="12"
                {...register('semester')}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-5 py-2 text-sm font-medium"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
