import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, Calendar, Download, Edit3, FileText, Trash2, Users } from 'lucide-react';
import { assignmentsApi } from '../../api/assignments.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { SafeHtml } from '../../components/common/SafeHtml.jsx';
import { formatDateTimeIST, formatRelativeDeadline } from '../../utils/date.js';
import { StudentSubmissionPanel } from '../../components/submissions/StudentSubmissionPanel.jsx';

export function AssignmentDetailPage() {
  const { assignmentId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['assignment', assignmentId],
    queryFn: () => assignmentsApi.getDetail(assignmentId),
  });

  const deleteMutation = useMutation({
    mutationFn: () => assignmentsApi.remove(assignmentId),
    onSuccess: () => {
      toast.success('Assignment deleted');
      queryClient.invalidateQueries({ queryKey: ['course'] });
      navigate(`/courses/${detailQuery.data?.assignment?.course?._id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleDownloadAttachment = async (att) => {
    try {
      const blob = await assignmentsApi.downloadAttachmentBlob(assignmentId, att.storageKey);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to download attachment'));
    }
  };

  if (detailQuery.isLoading) return <PageSkeleton />;
  if (detailQuery.isError) {
    return (
      <EmptyState
        title="Unable to load assignment"
        description={getApiErrorMessage(detailQuery.error)}
      />
    );
  }

  const { assignment, stats } = detailQuery.data;
  const isOwnerOrAdmin =
    user?.role === 'admin' || assignment.course?.teacher?.toString() === user?.id;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`/courses/${assignment.course?._id}`}
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-brand-600 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {assignment.course?.code}</span>
        </Link>

        <div className="rounded-xl bg-surface border border-hairline p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="rounded bg-brand-50 dark:bg-brand-800/40 px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-700 dark:text-brand-200">
                  {assignment.course?.code}
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-xs font-medium capitalize ${
                    assignment.status === 'published'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-ochre-50 text-ochre-700 dark:bg-ochre-700/20 dark:text-ochre-500'
                  }`}
                >
                  {assignment.status}
                </span>
              </div>
              <h1 className="text-3xl font-bold">{assignment.title}</h1>
            </div>

            {isOwnerOrAdmin && (
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/assignments/${assignment._id}/submissions`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-2 text-xs font-medium"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Grade Submissions ({stats.submissionCount})</span>
                </Link>
                <Link
                  to={`/assignments/${assignment._id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium hover:bg-muted"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Delete this assignment?')) deleteMutation.mutate();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 text-rose-700 px-3 py-2 text-xs font-medium hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-hairline text-xs">
            <div className="flex items-center gap-2 text-ink-muted">
              <Calendar className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <div>
                <p className="font-medium text-ink">{formatDateTimeIST(assignment.dueDate)}</p>
                <p className="font-mono">{formatRelativeDeadline(assignment.dueDate)}</p>
              </div>
            </div>
            <div>
              <p className="text-ink-muted">Max Marks</p>
              <p className="font-mono font-semibold text-sm">{assignment.maxMarks}</p>
            </div>
            <div>
              <p className="text-ink-muted">Allowed Types</p>
              <p className="font-mono font-semibold uppercase">
                {assignment.allowedFileTypes?.join(', ')} (max{' '}
                {Math.round(assignment.maxFileSizeBytes / (1024 * 1024))} MB)
              </p>
            </div>
            <div>
              <p className="text-ink-muted">Late Policy</p>
              <p className="font-semibold capitalize">
                {assignment.latePolicy?.mode === 'penalty'
                  ? `-${assignment.latePolicy.penaltyPercentPerDay}% / day`
                  : assignment.latePolicy?.mode}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-hairline">
            <h2 className="text-base font-semibold mb-2">Instructions</h2>
            <SafeHtml html={assignment.description} className="text-ink-muted" />
          </div>

          {assignment.attachments?.length > 0 && (
            <div className="pt-3 border-t border-hairline">
              <h2 className="text-base font-semibold mb-2">Reference Attachments</h2>
              <div className="flex flex-wrap gap-2">
                {assignment.attachments.map((att) => (
                  <button
                    key={att.storageKey}
                    type="button"
                    onClick={() => handleDownloadAttachment(att)}
                    className="inline-flex items-center gap-2 rounded-lg border border-hairline px-3 py-1.5 text-xs hover:bg-muted"
                  >
                    <FileText className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                    <span>{att.originalName}</span>
                    <Download className="h-3.5 w-3.5 text-ink-muted" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {assignment.rubric?.length > 0 && (
            <div className="pt-3 border-t border-hairline">
              <h2 className="text-base font-semibold mb-2">Grading Rubric</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hairline font-mono text-ink-muted">
                    <tr>
                      <th className="py-2">Criterion</th>
                      <th className="py-2">Description</th>
                      <th className="py-2 text-right">Max Marks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {assignment.rubric.map((r) => (
                      <tr key={r._id || r.criterion}>
                        <td className="py-2 font-medium">{r.criterion}</td>
                        <td className="py-2 text-ink-muted">{r.description || '—'}</td>
                        <td className="py-2 text-right font-mono font-semibold">{r.maxMarks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {user?.role === 'student' && <StudentSubmissionPanel assignment={assignment} />}
    </div>
  );
}
