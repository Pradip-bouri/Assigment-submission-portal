import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { assignmentsApi } from '../../api/assignments.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { RichTextEditor } from '../../components/common/RichTextEditor.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { toDatetimeLocalValue } from '../../utils/date.js';

const FILE_TYPES = ['pdf', 'docx', 'zip', 'image', 'code'];

const schema = z.object({
  title: z.string().min(3, 'Title is required'),
  description: z.string().min(3, 'Instructions are required'),
  dueDate: z.string().min(1, 'Due date is required'),
  maxMarks: z.coerce.number().min(1).max(1000),
  maxFileSizeMB: z.coerce.number().min(1).max(25),
  allowedFileTypes: z
    .array(z.enum(['pdf', 'docx', 'zip', 'image', 'code']))
    .min(1, 'Select at least 1 file type'),
  lateMode: z.enum(['allowed', 'penalty', 'blocked']),
  penaltyPercentPerDay: z.coerce.number().min(0).max(100),
  maxPenaltyPercent: z.coerce.number().min(0).max(100),
  status: z.enum(['draft', 'published']),
  confirmSafeguard: z.boolean().optional(),
  rubric: z
    .array(
      z.object({
        criterion: z.string().min(1, 'Criterion name required'),
        maxMarks: z.coerce.number().min(0),
        description: z.string().optional(),
      })
    )
    .optional(),
});

export function AssignmentFormPage() {
  const { courseId, assignmentId } = useParams();
  const isEdit = Boolean(assignmentId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [files, setFiles] = useState([]);

  const existingQuery = useQuery({
    queryKey: ['assignment', assignmentId],
    queryFn: () => assignmentsApi.getDetail(assignmentId),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '<p>Describe the deliverable and grading expectations.</p>',
      dueDate: toDatetimeLocalValue(new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()),
      maxMarks: 100,
      maxFileSizeMB: 10,
      allowedFileTypes: ['pdf', 'zip'],
      lateMode: 'penalty',
      penaltyPercentPerDay: 10,
      maxPenaltyPercent: 50,
      status: 'published',
      confirmSafeguard: false,
      rubric: [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'rubric' });

  useEffect(() => {
    if (isEdit && existingQuery.data?.assignment) {
      const a = existingQuery.data.assignment;
      reset({
        title: a.title,
        description: a.description,
        dueDate: toDatetimeLocalValue(a.dueDate),
        maxMarks: a.maxMarks,
        maxFileSizeMB: Math.round((a.maxFileSizeBytes || 10485760) / (1024 * 1024)),
        allowedFileTypes: a.allowedFileTypes || ['pdf'],
        lateMode: a.latePolicy?.mode || 'penalty',
        penaltyPercentPerDay: a.latePolicy?.penaltyPercentPerDay ?? 10,
        maxPenaltyPercent: a.latePolicy?.maxPenaltyPercent ?? 50,
        status: a.status,
        confirmSafeguard: false,
        rubric: a.rubric || [],
      });
    }
  }, [isEdit, existingQuery.data, reset]);

  const mutation = useMutation({
    mutationFn: (formData) =>
      isEdit
        ? assignmentsApi.update(assignmentId, formData)
        : assignmentsApi.create(courseId, formData),
    onSuccess: (res) => {
      toast.success(isEdit ? 'Assignment updated' : 'Assignment created');
      queryClient.invalidateQueries({ queryKey: ['course'] });
      queryClient.invalidateQueries({ queryKey: ['assignment', assignmentId] });
      navigate(`/assignments/${res.assignment._id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isEdit && existingQuery.isLoading) return <PageSkeleton />;

  const descriptionVal = watch('description');
  const selectedTypes = watch('allowedFileTypes') || [];
  const lateMode = watch('lateMode');
  const submissionCount = existingQuery.data?.stats?.submissionCount || 0;
  const resolvedCourseId = courseId || existingQuery.data?.assignment?.course?._id;

  const toggleType = (type) => {
    const next = selectedTypes.includes(type)
      ? selectedTypes.filter((t) => t !== type)
      : [...selectedTypes, type];
    setValue('allowedFileTypes', next, { shouldValidate: true });
  };

  const onSubmit = (values) => {
    const fd = new FormData();
    fd.append('title', values.title);
    fd.append('description', values.description);
    fd.append('dueDate', new Date(values.dueDate).toISOString());
    fd.append('maxMarks', String(values.maxMarks));
    fd.append('maxFileSizeBytes', String(values.maxFileSizeMB * 1024 * 1024));
    fd.append('allowedFileTypes', JSON.stringify(values.allowedFileTypes));
    fd.append(
      'latePolicy',
      JSON.stringify({
        mode: values.lateMode,
        penaltyPercentPerDay: values.penaltyPercentPerDay,
        maxPenaltyPercent: values.maxPenaltyPercent,
      })
    );
    fd.append('rubric', JSON.stringify(values.rubric || []));
    fd.append('status', values.status);
    if (values.confirmSafeguard) {
      fd.append('confirmSafeguard', 'true');
    }
    files.forEach((f) => fd.append('attachments', f));
    mutation.mutate(fd);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          to={isEdit ? `/assignments/${assignmentId}` : `/courses/${resolvedCourseId}`}
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-brand-600 mb-2"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Link>
        <h1 className="text-3xl font-bold">{isEdit ? 'Edit Assignment' : 'Create Assignment'}</h1>
      </div>

      {isEdit && submissionCount > 0 && (
        <div className="rounded-xl bg-ochre-50 dark:bg-ochre-700/20 border border-ochre-100 dark:border-ochre-700/50 p-4 text-sm text-ochre-700 dark:text-ochre-500 space-y-2">
          <p className="font-medium">
            Safeguard Notice: {submissionCount} student submission(s) already exist for this
            assignment.
          </p>
          <label className="inline-flex items-center gap-2 text-xs">
            <input type="checkbox" {...register('confirmSafeguard')} />
            <span>Confirm safeguard if modifying max marks or restricting allowed file types</span>
          </label>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-xl bg-surface border border-hairline p-6 space-y-5"
      >
        <div>
          <label htmlFor="a-title" className="block text-sm font-medium mb-1">
            Assignment Title
          </label>
          <input
            id="a-title"
            {...register('title')}
            className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            placeholder="e.g. SRS & Architecture Document"
          />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
        </div>

        <div>
          <label htmlFor="a-desc" className="block text-sm font-medium mb-1">
            Instructions (Rich Text)
          </label>
          <RichTextEditor
            id="a-desc"
            value={descriptionVal}
            onChange={(val) => setValue('description', val, { shouldValidate: true })}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="a-due" className="block text-sm font-medium mb-1">
              Due Date &amp; Time
            </label>
            <input
              id="a-due"
              type="datetime-local"
              {...register('dueDate')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="a-marks" className="block text-sm font-medium mb-1">
              Max Marks
            </label>
            <input
              id="a-marks"
              type="number"
              {...register('maxMarks')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="a-size" className="block text-sm font-medium mb-1">
              Max File Size (MB)
            </label>
            <input
              id="a-size"
              type="number"
              min="1"
              max="25"
              {...register('maxFileSizeMB')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium mb-2">Allowed File Categories</span>
          <div className="flex flex-wrap gap-2">
            {FILE_TYPES.map((type) => {
              const active = selectedTypes.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleType(type)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border uppercase ${
                    active
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
          {errors.allowedFileTypes && (
            <p className="mt-1 text-xs text-rose-600">{errors.allowedFileTypes.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="a-late" className="block text-sm font-medium mb-1">
              Late Submission Policy
            </label>
            <select
              id="a-late"
              {...register('lateMode')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            >
              <option value="allowed">Allowed (no penalty)</option>
              <option value="penalty">Penalty per day (%)</option>
              <option value="blocked">Blocked after deadline</option>
            </select>
          </div>
          {lateMode === 'penalty' && (
            <>
              <div>
                <label htmlFor="a-pen" className="block text-sm font-medium mb-1">
                  Penalty % / Day
                </label>
                <input
                  id="a-pen"
                  type="number"
                  {...register('penaltyPercentPerDay')}
                  className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="a-maxpen" className="block text-sm font-medium mb-1">
                  Max Penalty %
                </label>
                <input
                  id="a-maxpen"
                  type="number"
                  {...register('maxPenaltyPercent')}
                  className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm font-mono"
                />
              </div>
            </>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Grading Rubric (Optional)</span>
            <button
              type="button"
              onClick={() => append({ criterion: '', maxMarks: 20, description: '' })}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Criterion</span>
            </button>
          </div>
          {fields.map((field, idx) => (
            <div key={field.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <input
                {...register(`rubric.${idx}.criterion`)}
                placeholder="Criterion"
                className="sm:col-span-5 rounded-lg border border-hairline bg-canvas/50 px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                {...register(`rubric.${idx}.maxMarks`)}
                placeholder="Marks"
                className="sm:col-span-2 rounded-lg border border-hairline bg-canvas/50 px-2.5 py-1.5 text-sm font-mono"
              />
              <input
                {...register(`rubric.${idx}.description`)}
                placeholder="Description"
                className="sm:col-span-4 rounded-lg border border-hairline bg-canvas/50 px-2.5 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => remove(idx)}
                className="sm:col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                aria-label="Remove criterion"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="a-files" className="block text-sm font-medium mb-1">
              Reference Attachments (Optional)
            </label>
            <input
              id="a-files"
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-brand-700 dark:file:bg-brand-800/40 dark:file:text-brand-200"
            />
          </div>
          <div>
            <label htmlFor="a-status" className="block text-sm font-medium mb-1">
              Publish Status
            </label>
            <select
              id="a-status"
              {...register('status')}
              className="w-full rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            >
              <option value="draft">Draft (hidden from students)</option>
              <option value="published">Published (notify students)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-medium"
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Update Assignment' : 'Save Assignment'}
          </button>
        </div>
      </form>
    </div>
  );
}
