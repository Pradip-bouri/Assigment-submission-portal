import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Send,
} from 'lucide-react';
import { gradesApi } from '../../api/grades.api.js';
import { submissionsApi } from '../../api/submissions.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { FilePreviewModal } from '../../components/submissions/FilePreviewModal.jsx';
import { formatDateTimeIST } from '../../utils/date.js';

const STATUS_TABS = [
  { id: '', label: 'All' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'late', label: 'Late' },
  { id: 'not_submitted', label: 'Not Submitted' },
  { id: 'graded', label: 'Graded' },
];

export function AssignmentSubmissionsPage() {
  const { assignmentId } = useParams();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [previewTarget, setPreviewTarget] = useState(null);
  const [gradingRow, setGradingRow] = useState(null);
  const [rawMarks, setRawMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [rubricScores, setRubricScores] = useState([]);

  const listQuery = useQuery({
    queryKey: ['assignment-submissions', assignmentId, status, search, page],
    queryFn: () => gradesApi.listSubmissions(assignmentId, { status, search, page, limit: 15 }),
  });

  const gradeMutation = useMutation({
    mutationFn: ({ submissionId, payload }) => gradesApi.gradeSubmission(submissionId, payload),
    onSuccess: () => {
      toast.success('Grade saved');
      setGradingRow(null);
      queryClient.invalidateQueries({ queryKey: ['assignment-submissions', assignmentId] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const publishMutation = useMutation({
    mutationFn: () => gradesApi.publishAllGrades(assignmentId),
    onSuccess: (res) => {
      toast.success(`Published ${res.publishedCount} grade(s)`);
      queryClient.invalidateQueries({ queryKey: ['assignment-submissions', assignmentId] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const triggerBlobDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = async () => {
    try {
      const blob = await gradesApi.exportCsvBlob(assignmentId);
      triggerBlobDownload(blob, `grades_${assignmentId}.csv`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDownloadZip = async () => {
    try {
      const blob = await gradesApi.downloadZipBlob(assignmentId);
      triggerBlobDownload(blob, `submissions_${assignmentId}.zip`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleFileDownload = async (submissionId, version, file) => {
    try {
      const blob = await submissionsApi.fetchFileBlob(submissionId, version, file.storageKey, false);
      triggerBlobDownload(blob, file.originalName);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const openGradeModal = (row, assignment) => {
    setGradingRow(row);
    setRawMarks(row.grade ? String(row.grade.rawMarks) : '');
    setFeedback(row.grade?.feedback || '');
    setPublishNow(row.grade ? row.grade.isPublished : true);

    const baseRubric = (assignment.rubric || []).map((crit) => {
      const existing = row.grade?.rubricScores?.find(
        (rs) => rs.criterionId === crit._id || rs.criterion === crit.criterion
      );
      return {
        criterionId: crit._id,
        criterion: crit.criterion,
        maxMarks: crit.maxMarks,
        awardedMarks: existing ? existing.awardedMarks : 0,
        comment: existing ? existing.comment : '',
      };
    });
    setRubricScores(baseRubric);
  };

  const handleRubricChange = (idx, field, val) => {
    const updated = rubricScores.map((item, i) =>
      i === idx ? { ...item, [field]: field === 'awardedMarks' ? Number(val) : val } : item
    );
    setRubricScores(updated);
    if (field === 'awardedMarks') {
      const total = updated.reduce((acc, r) => acc + (Number(r.awardedMarks) || 0), 0);
      setRawMarks(String(total));
    }
  };

  const handleSaveGrade = (e) => {
    e.preventDefault();
    gradeMutation.mutate({
      submissionId: gradingRow.submission._id,
      payload: {
        rawMarks: Number(rawMarks),
        feedback,
        rubricScores: rubricScores.map(({ criterionId, criterion, awardedMarks, comment }) => ({
          criterionId,
          criterion,
          awardedMarks: Number(awardedMarks) || 0,
          comment,
        })),
        publish: publishNow,
      },
    });
  };

  if (listQuery.isLoading) return <PageSkeleton />;
  if (listQuery.isError) {
    return (
      <EmptyState
        title="Unable to load submissions"
        description={getApiErrorMessage(listQuery.error)}
      />
    );
  }

  const { assignment, items, pagination } = listQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <Link
            to={`/assignments/${assignmentId}`}
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-brand-600 mb-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to {assignment.title}</span>
          </Link>
          <h1 className="text-3xl font-bold">Submissions &amp; Grading</h1>
          <p className="text-sm text-ink-muted mt-1">
            Max Marks: <span className="font-mono">{assignment.maxMarks}</span> • Due:{' '}
            {formatDateTimeIST(assignment.dueDate)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            <Archive className="h-4 w-4" />
            <span>Bulk ZIP</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => publishMutation.mutate()}
            disabled={publishMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-2 text-xs font-medium"
          >
            <Send className="h-4 w-4" />
            <span>Publish All Grades</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatus(t.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                status === t.id
                  ? 'bg-brand-600 text-white'
                  : 'bg-surface border border-hairline text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search student or roll number..."
          aria-label="Search submissions"
          className="w-full lg:w-72 rounded-lg border border-hairline bg-surface px-3 py-2 text-sm"
        />
      </div>

      <div className="rounded-xl bg-surface border border-hairline overflow-x-auto">
        {items.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No matching students"
              description="Try adjusting the status filter or search."
            />
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline font-mono text-xs uppercase text-ink-muted">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Submitted (IST)</th>
                <th className="py-3 px-4">Files</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {items.map((row) => {
                const sub = row.submission;
                const latestVer = sub?.versions?.[sub.versions.length - 1];
                return (
                  <tr key={row.student._id}>
                    <td className="py-3 px-4">
                      <p className="font-medium">{row.student.name}</p>
                      <p className="text-xs font-mono text-ink-muted">
                        {row.student.rollNumber || row.student.email}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 font-mono text-xs font-medium capitalize ${
                          row.status === 'graded'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : row.status === 'late'
                            ? 'bg-ochre-50 text-ochre-700 dark:bg-ochre-700/20 dark:text-ochre-500'
                            : row.status === 'submitted'
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-800/40 dark:text-brand-200'
                            : 'bg-muted text-ink-muted'
                        }`}
                      >
                        {row.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-ink-muted">
                      {sub ? formatDateTimeIST(sub.submittedAt) : '—'}
                    </td>
                    <td className="py-3 px-4">
                      {latestVer ? (
                        <div className="flex flex-wrap gap-1.5">
                          {latestVer.files.map((file) => {
                            const canPreview =
                              file.mimeType === 'application/pdf' ||
                              file.mimeType?.startsWith('image/');
                            return (
                              <span
                                key={file.storageKey}
                                className="inline-flex items-center gap-1 rounded bg-muted px-2 py-1 text-xs"
                              >
                                <span className="max-w-[120px] truncate font-mono">
                                  {file.originalName}
                                </span>
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewTarget({
                                        submissionId: sub._id,
                                        version: latestVer.versionNumber,
                                        file,
                                      })
                                    }
                                    aria-label={`Preview ${file.originalName}`}
                                    className="text-brand-600 dark:text-brand-400 hover:opacity-80"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleFileDownload(sub._id, latestVer.versionNumber, file)
                                  }
                                  aria-label={`Download ${file.originalName}`}
                                  className="text-ink-muted hover:text-ink"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">No files</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {row.grade ? (
                        <div>
                          <span className="font-mono font-semibold">
                            {row.grade.finalMarks} / {assignment.maxMarks}
                          </span>
                          {row.grade.isPublished ? (
                            <span className="ml-1.5 text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5">
                              <CheckCircle2 className="h-3 w-3" /> Published
                            </span>
                          ) : (
                            <span className="ml-1.5 text-ochre-600 dark:text-ochre-500">Draft</span>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {sub && (
                        <button
                          type="button"
                          onClick={() => openGradeModal(row, assignment)}
                          className="rounded-lg bg-brand-50 dark:bg-brand-800/40 text-brand-700 dark:text-brand-200 hover:bg-brand-100 px-3 py-1.5 text-xs font-medium"
                        >
                          {row.grade ? 'Edit Grade' : 'Grade'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span className="font-mono">
          Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1 rounded border border-hairline disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1 rounded border border-hairline disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      <Modal
        isOpen={Boolean(gradingRow)}
        onClose={() => setGradingRow(null)}
        title={`Grade: ${gradingRow?.student?.name || ''}`}
      >
        {gradingRow && (
          <form onSubmit={handleSaveGrade} className="space-y-4">
            {rubricScores.length > 0 && (
              <div className="space-y-2 border-b border-hairline pb-3">
                <p className="text-xs font-mono uppercase text-ink-muted">Rubric Breakdown</p>
                {rubricScores.map((crit, idx) => (
                  <div
                    key={crit.criterionId || idx}
                    className="grid grid-cols-12 gap-2 items-center text-xs"
                  >
                    <span className="col-span-5 font-medium">
                      {crit.criterion} (/{crit.maxMarks})
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={crit.maxMarks}
                      value={crit.awardedMarks}
                      onChange={(e) => handleRubricChange(idx, 'awardedMarks', e.target.value)}
                      className="col-span-3 rounded border border-hairline bg-canvas/50 px-2 py-1 font-mono"
                    />
                    <input
                      placeholder="Comment"
                      value={crit.comment}
                      onChange={(e) => handleRubricChange(idx, 'comment', e.target.value)}
                      className="col-span-4 rounded border border-hairline bg-canvas/50 px-2 py-1"
                    />
                  </div>
                ))}
              </div>
            )}

            <div>
              <label htmlFor="grade-marks" className="block text-sm font-medium mb-1">
                Raw Marks (out of {assignment.maxMarks})
              </label>
              <input
                id="grade-marks"
                type="number"
                min="0"
                max={assignment.maxMarks}
                step="0.5"
                required
                value={rawMarks}
                onChange={(e) => setRawMarks(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
              />
              {gradingRow.submission?.isLate && assignment.latePolicy?.mode === 'penalty' && (
                <p className="mt-1 text-xs text-ochre-600 dark:text-ochre-500">
                  Note: Late penalty ({assignment.latePolicy.penaltyPercentPerDay}%/day) will be
                  deducted automatically.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="grade-feedback" className="block text-sm font-medium mb-1">
                Written Feedback
              </label>
              <textarea
                id="grade-feedback"
                rows={4}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Constructive feedback for the student..."
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
              />
              <span>Publish grade immediately to student</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGradingRow(null)}
                className="px-4 py-2 text-sm rounded-lg border border-hairline"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={gradeMutation.isPending}
                className="px-4 py-2 text-sm rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium"
              >
                {gradeMutation.isPending ? 'Saving...' : 'Save Grade'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <FilePreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
