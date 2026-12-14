import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck,
  History,
  UploadCloud,
  X,
} from 'lucide-react';
import { submissionsApi } from '../../api/submissions.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { formatDateTimeIST } from '../../utils/date.js';
import { Skeleton } from '../common/Skeleton.jsx';
import { FilePreviewModal } from './FilePreviewModal.jsx';

export function StudentSubmissionPanel({ assignment }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [receipt, setReceipt] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);

  const mySubQuery = useQuery({
    queryKey: ['my-submission', assignment._id],
    queryFn: () => submissionsApi.getMySubmission(assignment._id),
  });

  const submitMutation = useMutation({
    mutationFn: ({ formData }) =>
      submissionsApi.submitWork(assignment._id, formData, setUploadProgress),
    onSuccess: (data) => {
      toast.success(`Submission recorded (${data.receipt.receiptId})`);
      setReceipt(data.receipt);
      setSelectedFiles([]);
      setNotes('');
      setUploadProgress(0);
      queryClient.invalidateQueries({ queryKey: ['my-submission', assignment._id] });
    },
    onError: (err) => {
      setUploadProgress(0);
      toast.error(getApiErrorMessage(err));
    },
  });

  const addFiles = (incomingList) => {
    const incoming = Array.from(incomingList || []);
    const oversized = incoming.find((f) => f.size > assignment.maxFileSizeBytes);
    if (oversized) {
      const maxMb = Math.round(assignment.maxFileSizeBytes / (1024 * 1024));
      toast.error(`${oversized.name} exceeds ${maxMb} MB limit`);
      return;
    }
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, 10));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      toast.error('Please select at least one file');
      return;
    }
    const fd = new FormData();
    fd.append('notes', notes);
    selectedFiles.forEach((f) => fd.append('files', f));
    submitMutation.mutate({ formData: fd });
  };

  const handleDownload = async (submissionId, version, file) => {
    try {
      const blob = await submissionsApi.fetchFileBlob(submissionId, version, file.storageKey, false);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (mySubQuery.isLoading) return <Skeleton className="h-48" />;

  const submission = mySubQuery.data?.submission;
  const grade = mySubQuery.data?.grade;
  const isPastDue = Date.now() > new Date(assignment.dueDate).getTime();
  const isBlocked =
    submission?.status === 'graded' || (isPastDue && assignment.latePolicy?.mode === 'blocked');

  return (
    <div className="space-y-6">
      {grade && (
        <div className="rounded-xl bg-brand-50 dark:bg-brand-800/30 border border-brand-200 dark:border-brand-700 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-brand-800 dark:text-brand-100 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              <span>Published Grade &amp; Feedback</span>
            </h2>
            <span className="text-xl font-mono font-bold text-brand-700 dark:text-brand-200">
              {grade.finalMarks} / {assignment.maxMarks}
            </span>
          </div>
          {grade.latePenaltyApplied > 0 && (
            <p className="text-xs text-ochre-600 dark:text-ochre-500">
              Raw Marks: {grade.rawMarks} • Late Penalty Applied: -{grade.latePenaltyApplied}
            </p>
          )}
          <p className="text-sm text-ink whitespace-pre-line">
            {grade.feedback || 'No written feedback provided.'}
          </p>
          {grade.rubricScores?.length > 0 && (
            <div className="pt-2 border-t border-brand-200 dark:border-brand-700 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {grade.rubricScores.map((r) => (
                <div key={r.criterionId} className="bg-surface/80 rounded p-2">
                  <span className="font-semibold">{r.criterion}:</span>{' '}
                  <span className="font-mono">{r.awardedMarks} marks</span>
                  {r.comment && <p className="text-ink-muted mt-0.5">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {receipt && (
        <div
          role="status"
          className="rounded-xl bg-brand-50 dark:bg-brand-800/30 border border-brand-200 dark:border-brand-700 p-4 text-sm space-y-1"
        >
          <p className="font-semibold text-brand-800 dark:text-brand-100 flex items-center gap-2">
            <FileCheck className="h-4 w-4" />
            <span>Submission Confirmed — Receipt {receipt.receiptId}</span>
          </p>
          <p className="text-xs font-mono text-brand-700 dark:text-brand-200">
            Version v{receipt.versionNumber} received at {formatDateTimeIST(receipt.submittedAt)} IST
            {receipt.isLate ? ' (Flagged as Late)' : ' (On Time)'}
          </p>
        </div>
      )}

      <div className="rounded-xl bg-surface border border-hairline p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {submission ? 'Resubmit Assignment' : 'Submit Assignment'}
          </h2>
          {isPastDue && assignment.latePolicy?.mode !== 'blocked' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ochre-50 dark:bg-ochre-700/20 px-2.5 py-0.5 text-xs font-medium text-ochre-700 dark:text-ochre-500">
              <Clock className="h-3.5 w-3.5" />
              <span>Late Submission Window</span>
            </span>
          )}
        </div>

        {isBlocked ? (
          <p className="text-sm text-ink-muted">
            {submission?.status === 'graded'
              ? 'This assignment has been graded; further resubmissions are locked.'
              : 'The deadline has passed and late submissions are blocked for this assignment.'}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                addFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              aria-label="Upload assignment files"
              className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragActive
                  ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-800/20'
                  : 'border-hairline hover:border-brand-500'
              }`}
            >
              <UploadCloud className="h-8 w-8 mx-auto text-brand-600 dark:text-brand-400 mb-2" />
              <p className="text-sm font-medium">
                Drag and drop files here, or{' '}
                <span className="text-brand-600 dark:text-brand-400">browse</span>
              </p>
              <p className="text-xs font-mono text-ink-muted mt-1">
                Allowed: {assignment.allowedFileTypes?.join(', ').toUpperCase()} • Max{' '}
                {Math.round(assignment.maxFileSizeBytes / (1024 * 1024))} MB per file
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => addFiles(e.target.files)}
                className="hidden"
              />
            </div>

            {selectedFiles.length > 0 && (
              <ul className="space-y-1.5">
                {selectedFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-xs"
                  >
                    <span className="truncate font-mono font-medium">
                      {file.name} ({(file.size / 1024).toFixed(1)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-ink-muted hover:text-rose-600"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {submitMutation.isPending && (
              <div className="space-y-1" aria-label="Upload progress">
                <div className="flex justify-between text-xs font-mono text-ink-muted">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-brand-600 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="sub-notes" className="block text-sm font-medium mb-1">
                Submission Notes (Optional)
              </label>
              <textarea
                id="sub-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any notes for the grader..."
                className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-medium"
            >
              {submitMutation.isPending
                ? 'Submitting...'
                : submission
                ? `Submit Version v${submission.currentVersion + 1}`
                : 'Submit Assignment'}
            </button>
          </form>
        )}
      </div>

      {submission && (
        <div className="rounded-xl bg-surface border border-hairline p-6 space-y-4">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <History className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span>Submission Version History ({submission.versions?.length || 0})</span>
          </h2>
          <div className="space-y-3">
            {[...(submission.versions || [])].reverse().map((ver) => (
              <div key={ver.versionNumber} className="rounded-lg border border-hairline p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">Version v{ver.versionNumber}</span>
                    <span className="font-mono bg-muted px-2 py-0.5 rounded">{ver.receiptId}</span>
                    {ver.isLate && (
                      <span className="rounded bg-ochre-50 dark:bg-ochre-700/20 text-ochre-700 dark:text-ochre-500 px-2 py-0.5 font-medium">
                        Late
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-ink-muted">{formatDateTimeIST(ver.submittedAt)}</span>
                </div>
                {ver.notes && <p className="text-xs text-ink-muted">{ver.notes}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {ver.files.map((file) => {
                    const canPreview =
                      file.mimeType === 'application/pdf' || file.mimeType?.startsWith('image/');
                    return (
                      <div
                        key={file.storageKey}
                        className="inline-flex items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs"
                      >
                        <span className="font-mono font-medium">{file.originalName}</span>
                        {canPreview && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                submissionId: submission._id,
                                version: ver.versionNumber,
                                file,
                              })
                            }
                            className="text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownload(submission._id, ver.versionNumber, file)}
                          className="text-ink-muted hover:text-ink inline-flex items-center gap-1"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <FilePreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
