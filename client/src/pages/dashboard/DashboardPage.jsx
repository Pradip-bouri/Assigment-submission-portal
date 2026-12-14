import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, BookOpen, CheckCircle2, Clock, FileCheck, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { dashboardsApi } from '../../api/dashboards.api.js';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { formatDateTimeIST, formatRelativeDeadline } from '../../utils/date.js';

function StatCard({ label, value, icon: Icon, accent = 'text-brand-600 dark:text-brand-400' }) {
  return (
    <div className="rounded-xl bg-surface border border-hairline p-5 flex items-center justify-between">
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-ink-muted">{label}</p>
        <p className="mt-1.5 text-2xl font-display font-bold text-ink">{value}</p>
      </div>
      <div className={`p-3 rounded-lg bg-muted ${accent}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
    </div>
  );
}

function StudentDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'student'],
    queryFn: dashboardsApi.getStudent,
  });

  if (isLoading) return <PageSkeleton />;
  const { stats, upcomingDeadlines, recentGrades } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending"
          value={stats.pendingCount}
          icon={Clock}
          accent="text-ochre-600 dark:text-ochre-500"
        />
        <StatCard label="Submitted" value={stats.submittedCount} icon={FileCheck} />
        <StatCard
          label="Graded"
          value={stats.gradedCount}
          icon={CheckCircle2}
          accent="text-emerald-700 dark:text-emerald-400"
        />
        <StatCard
          label="Average Score"
          value={stats.averageScorePct !== null ? `${stats.averageScorePct}%` : '—'}
          icon={Award}
          accent="text-brand-600 dark:text-brand-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-surface border border-hairline p-5 space-y-4">
          <h2 className="text-lg font-semibold">Upcoming Deadlines</h2>
          {upcomingDeadlines.length === 0 ? (
            <EmptyState title="All caught up!" description="No upcoming assignment deadlines." />
          ) : (
            <div className="space-y-2.5">
              {upcomingDeadlines.map((item) => (
                <Link
                  key={item._id}
                  to={`/assignments/${item._id}`}
                  className="flex items-center justify-between rounded-lg border border-hairline p-3.5 hover:border-brand-500 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      <span className="font-mono font-medium">{item.courseCode}</span> •{' '}
                      {formatDateTimeIST(item.dueDate)}
                    </p>
                  </div>
                  <span className="text-xs font-mono px-2.5 py-1 rounded bg-muted text-ink capitalize">
                    {item.submissionStatus === 'not_submitted'
                      ? formatRelativeDeadline(item.dueDate)
                      : item.submissionStatus}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-5 space-y-4">
          <h2 className="text-lg font-semibold">Recent Published Grades</h2>
          {recentGrades.length === 0 ? (
            <EmptyState
              title="No grades published yet"
              description="Grades will appear here once published."
            />
          ) : (
            <div className="space-y-2.5">
              {recentGrades.map((g) => (
                <Link
                  key={g._id}
                  to={`/assignments/${g.assignment?._id}`}
                  className="flex items-center justify-between rounded-lg border border-hairline p-3.5 hover:border-brand-500"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">{g.assignment?.title}</p>
                    <p className="text-xs font-mono text-ink-muted">{g.course?.code}</p>
                  </div>
                  <span className="text-sm font-mono font-bold text-brand-600 dark:text-brand-400">
                    {g.finalMarks} / {g.assignment?.maxMarks}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TeacherDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'teacher'],
    queryFn: dashboardsApi.getTeacher,
  });

  if (isLoading) return <PageSkeleton />;
  const { stats, awaitingGrading, assignmentRates } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Courses" value={stats.coursesCount} icon={BookOpen} />
        <StatCard label="Assignments" value={stats.assignmentsCount} icon={FileCheck} />
        <StatCard
          label="Awaiting Grading"
          value={stats.awaitingGradingCount}
          icon={Clock}
          accent="text-ochre-600 dark:text-ochre-500"
        />
        <StatCard
          label="Total Submissions"
          value={stats.totalSubmissions}
          icon={Users}
          accent="text-emerald-700 dark:text-emerald-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-surface border border-hairline p-5">
          <h2 className="text-lg font-semibold mb-4">Submission Rate &amp; Average Score (%)</h2>
          {assignmentRates.length === 0 ? (
            <EmptyState title="No assignments yet" description="Create assignments to view analytics." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assignmentRates}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="ratePct"
                    name="Submission Rate %"
                    fill="#14534b"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="avgScorePct"
                    name="Avg Score %"
                    fill="#b45309"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-5 space-y-4">
          <h2 className="text-lg font-semibold">Submissions Awaiting Grading</h2>
          {awaitingGrading.length === 0 ? (
            <EmptyState
              title="All graded!"
              description="No pending submissions in your grading queue."
            />
          ) : (
            <div className="space-y-2.5">
              {awaitingGrading.map((sub) => (
                <Link
                  key={sub._id}
                  to={`/assignments/${sub.assignment?._id}/submissions`}
                  className="flex items-center justify-between rounded-lg border border-hairline p-3.5 hover:border-brand-500"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">{sub.student?.name}</p>
                    <p className="text-xs text-ink-muted">
                      {sub.assignment?.title} • {formatDateTimeIST(sub.submittedAt)}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-medium text-brand-600 dark:text-brand-400">
                    Grade →
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'admin'],
    queryFn: dashboardsApi.getAdmin,
  });

  if (isLoading) return <PageSkeleton />;
  const { stats, usersByRole, recentActivity } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={stats.totalUsers} icon={Users} />
        <StatCard label="Active Courses" value={stats.totalCourses} icon={BookOpen} />
        <StatCard label="Assignments" value={stats.totalAssignments} icon={FileCheck} />
        <StatCard
          label="Submissions"
          value={stats.totalSubmissions}
          icon={CheckCircle2}
          accent="text-emerald-700 dark:text-emerald-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-surface border border-hairline p-5">
          <h2 className="text-lg font-semibold mb-4">Users by Role</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={usersByRole}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="role" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Accounts" fill="#14534b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-surface border border-hairline p-5 space-y-3">
          <h2 className="text-lg font-semibold">Recent System Activity</h2>
          {recentActivity.length === 0 ? (
            <EmptyState title="No recent activity" />
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {recentActivity.map((log) => (
                <div
                  key={log._id}
                  className="flex items-center justify-between text-xs py-2 border-b border-hairline last:border-0"
                >
                  <div>
                    <span className="font-mono px-1.5 py-0.5 rounded bg-muted mr-2">
                      {log.action}
                    </span>
                    <span>{log.actor?.name || 'System'}</span>
                  </div>
                  <span className="text-ink-muted font-mono">
                    {formatDateTimeIST(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
          Overview
        </p>
        <h1 className="text-3xl font-bold text-ink mt-0.5">Welcome, {user?.name}</h1>
        <p className="text-sm text-ink-muted mt-1">
          {user?.role === 'student'
            ? 'Track upcoming deadlines, submissions, and published grades.'
            : user?.role === 'teacher'
            ? 'Monitor submission rates and grade pending student work.'
            : 'System-wide user, course, and audit activity overview.'}
        </p>
      </div>

      {user?.role === 'student' && <StudentDashboard />}
      {user?.role === 'teacher' && <TeacherDashboard />}
      {user?.role === 'admin' && <AdminDashboard />}
    </div>
  );
}
