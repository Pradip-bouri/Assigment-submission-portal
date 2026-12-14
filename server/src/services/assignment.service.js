import { Assignment } from '../models/Assignment.js';
import { Enrollment } from '../models/Enrollment.js';
import { Submission } from '../models/Submission.js';
import { Grade } from '../models/Grade.js';
import { ApiError } from '../middleware/errorHandler.js';
import { sanitizeRichText } from '../utils/sanitize.js';
import { toUtcDate, formatIST } from '../utils/timezone.js';
import { assertCourseAccess } from './course.service.js';
import { validateUploadedFile } from './fileValidation.service.js';
import { storageService } from './storage.service.js';
import { createBulkNotifications } from './notification.service.js';
import { sendEmail } from './email.service.js';
import { logAudit } from './audit.service.js';

const ATTACHMENT_CATEGORIES = ['pdf', 'docx', 'zip', 'image', 'code'];

async function saveAttachments(files = []) {
  const saved = [];
  try {
    for (const file of files) {
      const validated = await validateUploadedFile(file, {
        allowedCategories: ATTACHMENT_CATEGORIES,
        maxFileSizeBytes: 25 * 1024 * 1024,
      });
      const stored = await storageService.saveBuffer(validated.buffer, validated.ext);
      saved.push({
        originalName: validated.safeName,
        storageKey: stored.storageKey,
        mimeType: validated.mimeType,
        size: stored.size,
      });
    }
    return saved;
  } catch (err) {
    await Promise.all(saved.map((item) => storageService.deleteFile(item.storageKey)));
    throw err;
  }
}

async function notifyAssignmentPublished(assignment, course, io) {
  const enrollments = await Enrollment.find({ course: course._id, status: 'active' })
    .populate('student', 'email name')
    .lean();

  const studentIds = enrollments.map((e) => e.student._id);
  const dueIST = formatIST(assignment.dueDate);

  await createBulkNotifications({
    recipients: studentIds,
    type: 'assignment_published',
    title: `New Assignment: ${assignment.title}`,
    message: `${course.code} — Due ${dueIST} IST (Max ${assignment.maxMarks} marks).`,
    link: `/assignments/${assignment._id}`,
    io,
  });

  await Promise.all(
    enrollments.map((e) =>
      sendEmail({
        to: e.student.email,
        subject: `[${course.code}] New Assignment: ${assignment.title}`,
        text: `Hello ${e.student.name},\n\nA new assignment "${assignment.title}" has been published in ${course.name} (${course.code}).\nDue Date: ${dueIST} IST\nMax Marks: ${assignment.maxMarks}\n`,
      })
    )
  );
}

export async function listCourseAssignments(courseId, user) {
  const { course, isOwnerOrAdmin } = await assertCourseAccess(courseId, user);

  const filter = {
    course: course._id,
    isDeleted: false,
    ...(isOwnerOrAdmin ? {} : { status: 'published' }),
  };

  const assignments = await Assignment.find(filter).sort({ dueDate: 1 }).lean();

  if (isOwnerOrAdmin) {
    const counts = await Submission.aggregate([
      { $match: { assignment: { $in: assignments.map((a) => a._id) } } },
      { $group: { _id: '$assignment', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    return assignments.map((a) => ({
      ...a,
      submissionCount: countMap.get(a._id.toString()) || 0,
    }));
  }

  const mySubmissions = await Submission.find({
    student: user._id,
    assignment: { $in: assignments.map((a) => a._id) },
  })
    .select('assignment status isLate submittedAt')
    .lean();
  const subMap = new Map(mySubmissions.map((s) => [s.assignment.toString(), s]));

  return assignments.map((a) => ({
    ...a,
    mySubmission: subMap.get(a._id.toString()) || null,
  }));
}

export async function createAssignment(courseId, payload, files, user, io) {
  const { course } = await assertCourseAccess(courseId, user, { requireTeacherOrAdmin: true });

  const dueDate = toUtcDate(payload.dueDate);
  if (!dueDate) {
    throw new ApiError(400, 'INVALID_DUE_DATE', 'Invalid due date');
  }

  const attachments = await saveAttachments(files);

  const assignment = await Assignment.create({
    course: course._id,
    createdBy: user._id,
    title: payload.title,
    description: sanitizeRichText(payload.description),
    attachments,
    dueDate,
    maxMarks: payload.maxMarks,
    allowedFileTypes: payload.allowedFileTypes,
    maxFileSizeBytes: payload.maxFileSizeBytes,
    latePolicy: payload.latePolicy,
    rubric: payload.rubric || [],
    status: payload.status,
  });

  if (assignment.status === 'published') {
    await notifyAssignmentPublished(assignment, course, io);
  }

  return assignment;
}

export async function getAssignmentDetail(assignmentId, user) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false })
    .populate('course', 'name code semester teacher')
    .populate('createdBy', 'name email');

  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  const { isOwnerOrAdmin } = await assertCourseAccess(assignment.course._id, user);

  if (!isOwnerOrAdmin && assignment.status !== 'published') {
    throw new ApiError(403, 'FORBIDDEN', 'This assignment is not published yet');
  }

  const [submissionCount, gradedCount] = await Promise.all([
    Submission.countDocuments({ assignment: assignment._id }),
    Grade.countDocuments({ assignment: assignment._id }),
  ]);

  return {
    assignment,
    stats: {
      submissionCount,
      gradedCount,
    },
  };
}

export async function updateAssignment(assignmentId, payload, files, user, io) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  const { course } = await assertCourseAccess(assignment.course, user, {
    requireTeacherOrAdmin: true,
  });

  const existingSubmissions = await Submission.countDocuments({ assignment: assignment._id });
  const changingMaxMarks =
    payload.maxMarks !== undefined && Number(payload.maxMarks) !== assignment.maxMarks;
  const narrowingTypes =
    payload.allowedFileTypes !== undefined &&
    assignment.allowedFileTypes.some((t) => !payload.allowedFileTypes.includes(t));

  if (existingSubmissions > 0 && (changingMaxMarks || narrowingTypes) && !payload.confirmSafeguard) {
    throw new ApiError(
      409,
      'SAFEGUARD_CONFIRMATION_REQUIRED',
      `There are already ${existingSubmissions} student submission(s). Confirm safeguard to modify max marks or restrict allowed file types.`
    );
  }

  const wasDraft = assignment.status === 'draft';

  if (payload.title !== undefined) assignment.title = payload.title;
  if (payload.description !== undefined) {
    assignment.description = sanitizeRichText(payload.description);
  }
  if (payload.dueDate !== undefined) {
    const due = toUtcDate(payload.dueDate);
    if (!due) throw new ApiError(400, 'INVALID_DUE_DATE', 'Invalid due date');
    assignment.dueDate = due;
  }
  if (payload.maxMarks !== undefined) assignment.maxMarks = payload.maxMarks;
  if (payload.allowedFileTypes !== undefined) assignment.allowedFileTypes = payload.allowedFileTypes;
  if (payload.maxFileSizeBytes !== undefined) assignment.maxFileSizeBytes = payload.maxFileSizeBytes;
  if (payload.latePolicy !== undefined) assignment.latePolicy = payload.latePolicy;
  if (payload.rubric !== undefined) assignment.rubric = payload.rubric;
  if (payload.status !== undefined) assignment.status = payload.status;

  if (files && files.length > 0) {
    const newAttachments = await saveAttachments(files);
    assignment.attachments.push(...newAttachments);
  }

  await assignment.save();

  if (wasDraft && assignment.status === 'published') {
    await notifyAssignmentPublished(assignment, course, io);
  }

  return assignment;
}

export async function deleteAssignment(assignmentId, user, ipAddress, { force = false } = {}) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  await assertCourseAccess(assignment.course, user, { requireTeacherOrAdmin: true });

  const [submissionCount, gradedCount] = await Promise.all([
    Submission.countDocuments({ assignment: assignment._id }),
    Grade.countDocuments({ assignment: assignment._id }),
  ]);

  if (gradedCount > 0 && !force) {
    throw new ApiError(
      409,
      'CANNOT_DELETE_GRADED_ASSIGNMENT',
      `Cannot delete assignment with ${gradedCount} graded submission(s) without explicit force confirmation.`
    );
  }

  assignment.isDeleted = true;
  assignment.deletedAt = new Date();
  await assignment.save();

  await logAudit({
    actor: user._id,
    action: 'assignment_deleted',
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: { title: assignment.title, submissionCount, gradedCount, force },
    ipAddress,
  });

  return { deleted: true, id: assignment._id.toString() };
}

export async function getAuthorizedAttachment(assignmentId, fileKey, user) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  const { isOwnerOrAdmin } = await assertCourseAccess(assignment.course, user);
  if (!isOwnerOrAdmin && assignment.status !== 'published') {
    throw new ApiError(403, 'FORBIDDEN', 'Assignment is not published');
  }

  const attachment = assignment.attachments.find((a) => a.storageKey === fileKey);
  if (!attachment) {
    throw new ApiError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found');
  }

  const exists = await storageService.exists(attachment.storageKey);
  if (!exists) {
    throw new ApiError(404, 'FILE_MISSING', 'Attachment file is missing from storage');
  }

  return {
    attachment,
    stream: storageService.createReadStream(attachment.storageKey),
  };
}
