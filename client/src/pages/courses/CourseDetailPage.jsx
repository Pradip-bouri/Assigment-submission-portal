import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Copy,
  FileText,
  Megaphone,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { coursesApi } from '../../api/courses.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { SafeHtml } from '../../components/common/SafeHtml.jsx';
import { formatDateTimeIST, formatRelativeDeadline } from '../../utils/date.js';

const announcementSchema = z.object({
  title: z.string().min(2, 'Title is required'),
  body: z.string().min(2, 'Message is required'),
});

const inviteSchema = z.object({
  email: z.string().email('Valid student email is required'),
});

export function CourseDetailPage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [tab, setTab] = useState('assignments');

  const detailQuery = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => coursesApi.getDetail(courseId),
  });

  const annForm = useForm({ resolver: zodResolver(announcementSchema) });
  const inviteForm = useForm({ resolver: zodResolver(inviteSchema) });

  const annMutation = useMutation({
    mutationFn: (data) => coursesApi.postAnnouncement(courseId, data),
    onSuccess: () => {
      toast.success('Announcement posted');
      annForm.reset();
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const inviteMutation = useMutation({
    mutationFn: ({ email }) => coursesApi.inviteStudent(courseId, email),
    onSuccess: (res) => {
      toast.success(`Enrolled ${res.student.name}`);
      inviteForm.reset();
      queryClient.invalidateQueries({ queryKey: ['course', courseId] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => coursesApi.remove(courseId),
    onSuccess: () => {
      toast.success('Course archived');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      navigate('/courses');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (detailQuery.isLoading) return <PageSkeleton />;
  if (detailQuery.isError) {
    return (
      <EmptyState
        title="Unable to load course"
        description={getApiErrorMessage(detailQuery.error)}
        action={
          <Link to="/courses" className="text-sm text-brand-600 hover:underline">
            Back to courses
          </Link>
        }
      />
    );
  }

  const { course, enrolledStudents, assignments } = detailQuery.data;
  const isOwnerOrAdmin = user?.role === 'admin' || course.teacher?._id === user?.id;

  const copyJoinCode = () => {
    navigator.clipboard?.writeText(course.joinCode);
    toast.success(`Copied join code: ${course.joinCode}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-brand-600 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Courses</span>
        </Link>

        <div className="rounded-xl bg-surface border border-hairline p-6 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="rounded-md bg-brand-50 dark:bg-brand-800/40 px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-700 dark:text-brand-200">
                {course.code}
              </span>
              <span className="text-xs font-mono text-ink-muted">{course.semester}</span>
            </div>
            <h1 className="text-3xl font-bold">{course.name}</h1>
            <p className="mt-1.5 text-sm text-ink-muted max-w-2xl">{course.description}</p>
            <p className="mt-2.5 text-xs text-ink-muted">
              Instructor: <span className="font-medium text-ink">{course.teacher?.name}</span> (
              {course.teacher?.email})
            </p>
          </div>

          {isOwnerOrAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyJoinCode}
                className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 font-mono text-xs font-medium hover:bg-muted"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Code: {course.joinCode}</span>
              </button>
              <Link
                to={`/courses/${course._id}/assignments/new`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Assignment</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Archive ${course.code}? Enrolled students will be notified.`)) {
                    deleteMutation.mutate();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40 px-3 py-1.5 text-xs font-medium"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Archive</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex border-b border-hairline gap-6" role="tablist">
        {[
          { id: 'assignments', label: `Assignments (${assignments.length})`, icon: FileText },
          {
            id: 'announcements',
            label: `Announcements (${course.announcements?.length || 0})`,
            icon: Megaphone,
          },
          { id: 'students', label: `Students (${enrolledStudents.length})`, icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
                active
                  ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'assignments' && (
        <div className="space-y-3">
          {assignments.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No assignments yet"
              description={
                isOwnerOrAdmin
                  ? 'Create an assignment for this course.'
                  : 'Your instructor has not published any assignments yet.'
              }
            />
          ) : (
            assignments.map((a) => (
              <Link
                key={a._id}
                to={`/assignments/${a._id}`}
                className="block rounded-xl bg-surface border border-hairline p-4 hover:border-brand-500 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-ink">{a.title}</h3>
                      {a.status === 'draft' && (
                        <span className="rounded bg-ochre-50 dark:bg-ochre-700/20 text-ochre-700 dark:text-ochre-500 px-2 py-0.5 text-xs font-mono font-medium">
                          Draft
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted mt-1">
                      Max Marks: <span className="font-mono">{a.maxMarks}</span> • Due:{' '}
                      {formatDateTimeIST(a.dueDate)}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-medium px-2.5 py-1 rounded-full bg-muted text-ink">
                    {formatRelativeDeadline(a.dueDate)}
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-6">
          {isOwnerOrAdmin && (
            <form
              onSubmit={annForm.handleSubmit((v) => annMutation.mutate(v))}
              className="rounded-xl bg-surface border border-hairline p-5 space-y-3"
            >
              <h3 className="font-semibold text-sm">Post Announcement</h3>
              <input
                {...annForm.register('title')}
                placeholder="Announcement title"
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                {...annForm.register('body')}
                placeholder="Write your announcement..."
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={annMutation.isPending}
                className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-medium"
              >
                {annMutation.isPending ? 'Posting...' : 'Post Announcement'}
              </button>
            </form>
          )}

          {course.announcements?.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No announcements"
              description="Course updates and notices will appear here."
            />
          ) : (
            <div className="space-y-3">
              {course.announcements.map((ann) => (
                <div
                  key={ann._id}
                  className="rounded-xl bg-surface border border-hairline p-5"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-semibold">{ann.title}</h3>
                    <span className="text-xs font-mono text-ink-muted">
                      {formatDateTimeIST(ann.createdAt)}
                    </span>
                  </div>
                  <SafeHtml html={ann.body} className="text-ink-muted" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'students' && (
        <div className="space-y-4">
          {isOwnerOrAdmin && (
            <form
              onSubmit={inviteForm.handleSubmit((v) => inviteMutation.mutate(v))}
              className="rounded-xl bg-surface border border-hairline p-4 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="email"
                {...inviteForm.register('email')}
                placeholder="Enroll student by university email (e.g. student05@uniportal.edu)"
                className="flex-1 rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={inviteMutation.isPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-medium"
              >
                <UserPlus className="h-4 w-4" />
                <span>Enroll Student</span>
              </button>
            </form>
          )}

          {enrolledStudents.length === 0 ? (
            <EmptyState icon={Users} title="No students enrolled" />
          ) : (
            <div className="rounded-xl bg-surface border border-hairline overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-hairline font-mono text-xs uppercase text-ink-muted">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {enrolledStudents.map((st) => (
                    <tr key={st._id}>
                      <td className="py-3 px-4 font-medium">{st.name}</td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-muted">
                        {st.rollNumber || '—'}
                      </td>
                      <td className="py-3 px-4 text-ink-muted">{st.email}</td>
                      <td className="py-3 px-4 capitalize text-xs text-ink-muted">
                        {st.enrolledBy?.replace('_', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
