import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { BookOpen, KeyRound, Plus, Users, FileText } from 'lucide-react';
import { coursesApi } from '../../api/courses.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { Modal } from '../../components/common/Modal.jsx';

const createCourseSchema = z.object({
  name: z.string().min(3, 'Course name must be at least 3 characters'),
  code: z
    .string()
    .min(2, 'Course code is required')
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, 'Alphanumeric and hyphens only'),
  semester: z.string().min(2, 'Semester is required'),
  description: z.string().max(2000).optional(),
});

const joinCourseSchema = z.object({
  joinCode: z.string().min(4, 'Enter the course join code'),
});

export function CoursesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const canCreate = user?.role === 'teacher' || user?.role === 'admin';
  const isStudent = user?.role === 'student';

  const coursesQuery = useQuery({
    queryKey: ['courses'],
    queryFn: coursesApi.list,
  });

  const createForm = useForm({
    resolver: zodResolver(createCourseSchema),
    defaultValues: { name: '', code: '', semester: 'Fall 2026', description: '' },
  });

  const joinForm = useForm({
    resolver: zodResolver(joinCourseSchema),
    defaultValues: { joinCode: '' },
  });

  const createMutation = useMutation({
    mutationFn: coursesApi.create,
    onSuccess: () => {
      toast.success('Course created');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setCreateOpen(false);
      createForm.reset();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const joinMutation = useMutation({
    mutationFn: ({ joinCode }) => coursesApi.joinByCode(joinCode),
    onSuccess: (data) => {
      toast.success(`Joined ${data.course.code}`);
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setJoinOpen(false);
      joinForm.reset();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (coursesQuery.isLoading) return <PageSkeleton />;

  const courses = coursesQuery.data?.courses || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Curriculum
          </p>
          <h1 className="text-3xl font-bold mt-0.5">Courses</h1>
          <p className="text-sm text-ink-muted mt-1">
            {canCreate
              ? 'Create and manage your software engineering courses.'
              : 'Access your enrolled courses or join a new one with a course code.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isStudent && (
            <button
              type="button"
              onClick={() => setJoinOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-medium"
            >
              <KeyRound className="h-4 w-4" />
              <span>Join Course</span>
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-medium"
            >
              <Plus className="h-4 w-4" />
              <span>Create Course</span>
            </button>
          )}
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses yet"
          description={
            canCreate
              ? 'Create your first course to publish assignments and invite students.'
              : 'Ask your instructor for a join code to enroll in a course.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => (
            <Link
              key={course._id}
              to={`/courses/${course._id}`}
              className="group rounded-xl bg-surface border border-hairline p-5 hover:border-brand-500 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-block rounded-md bg-brand-50 dark:bg-brand-800/40 px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-700 dark:text-brand-200">
                    {course.code}
                  </span>
                  <span className="text-xs font-mono text-ink-muted">{course.semester}</span>
                </div>
                <h2 className="text-xl font-semibold group-hover:text-brand-600 dark:group-hover:text-brand-400">
                  {course.name}
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted line-clamp-2">
                  {course.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-4 pt-4 border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
                <span>{course.teacher?.name}</span>
                <div className="flex items-center gap-3 font-mono">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {course.enrolledCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    {course.assignmentCount}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create New Course">
        <form onSubmit={createForm.handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div>
            <label htmlFor="c-name" className="block text-sm font-medium mb-1">
              Course Name
            </label>
            <input
              id="c-name"
              {...createForm.register('name')}
              placeholder="Software Engineering"
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            />
            {createForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-600">{createForm.formState.errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="c-code" className="block text-sm font-medium mb-1">
                Course Code
              </label>
              <input
                id="c-code"
                {...createForm.register('code')}
                placeholder="CS301"
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm uppercase font-mono"
              />
              {createForm.formState.errors.code && (
                <p className="mt-1 text-xs text-rose-600">{createForm.formState.errors.code.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="c-sem" className="block text-sm font-medium mb-1">
                Semester
              </label>
              <input
                id="c-sem"
                {...createForm.register('semester')}
                placeholder="Fall 2026"
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
              {createForm.formState.errors.semester && (
                <p className="mt-1 text-xs text-rose-600">
                  {createForm.formState.errors.semester.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="c-desc" className="block text-sm font-medium mb-1">
              Description
            </label>
            <textarea
              id="c-desc"
              rows={3}
              {...createForm.register('description')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm rounded-lg border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 text-sm rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={joinOpen} onClose={() => setJoinOpen(false)} title="Join Course via Code">
        <form onSubmit={joinForm.handleSubmit((v) => joinMutation.mutate(v))} className="space-y-4">
          <div>
            <label htmlFor="join-code" className="block text-sm font-medium mb-1">
              Course Join Code
            </label>
            <input
              id="join-code"
              {...joinForm.register('joinCode')}
              placeholder="e.g. CS301FALL"
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm uppercase font-mono"
            />
            {joinForm.formState.errors.joinCode && (
              <p className="mt-1 text-xs text-rose-600">
                {joinForm.formState.errors.joinCode.message}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setJoinOpen(false)}
              className="px-4 py-2 text-sm rounded-lg border border-hairline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={joinMutation.isPending}
              className="px-4 py-2 text-sm rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium"
            >
              {joinMutation.isPending ? 'Joining...' : 'Join Course'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
