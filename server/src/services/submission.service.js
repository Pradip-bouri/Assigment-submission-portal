import crypto from 'crypto';
import { Assignment } from '../models/Assignment.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Submission } from '../models/Submission.js';
import { Grade } from '../models/Grade.js';
import { ApiError } from '../middleware/errorHandler.js';
import { formatIST } from '../utils/timezone.js';
import { validateUploadedFile } from './fileValidation.service.js';
import { storageService } from './storage.service.js';
import { plagiarismService } from './plagiarism.service.js';
import { createNotification } from './notification.service.js';
import { sendEmail } from './email.service.js';

export async function submitAssignment(assignmentId, files, notes, student, io) {
  if (!files || files.length === 0) {
    throw new ApiError(400, 'NO_FILES_UPLOADED', 'Please attach at least one file to submit');
  }

  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }
  if (assignment.status !== 'published') {
    throw new ApiError(403, 'ASSIGNMENT_NOT_PUBLISHED', 'This assignment is not accepting submissions yet');
  }

  const course = await Course.findOne({ _id: assignment.course, isDeleted: false });
  if (!course) {
    throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course is no longer active');
  }

  const enrollment = await Enrollment.findOne({
    student: student._id,
    course: course._id,
    status: 'active',
  });
  if (!enrollment) {
    throw new ApiError(403, 'NOT_ENROLLED', 'You must be enrolled in this course to submit');
  }

  const existing = await Submission.findOne({ student: student._id, assignment: assignment._id });
  if (existing && existing.status === 'graded') {
    throw new ApiError(
      409,
      'ALREADY_GRADED',
      'This submission has already been graded and can no longer be modified'
    );
  }

  // Evaluate deadline at persistence time (handles deadline passing mid-upload)
  const now = new Date();
  const isLate = now.getTime() > assignment.dueDate.getTime();
  if (isLate && assignment.latePolicy?.mode === 'blocked') {
    throw new ApiError(
      400,
      'DEADLINE_PASSED',
      `Deadline (${formatIST(assignment.dueDate)} IST) has passed and late submissions are blocked`
    );
  }

  // Validate all files (size + extension + magic-byte real MIME) before storing any
  const validatedFiles = [];
  for (const file of files) {
    const validated = await validateUploadedFile(file, {
      allowedCategories: assignment.allowedFileTypes,
      maxFileSizeBytes: assignment.maxFileSizeBytes,
    });
    validatedFiles.push(validated);
  }

  const savedFiles = [];
  try {
    for (const vf of validatedFiles) {
      const stored = await storageService.saveBuffer(vf.buffer, vf.ext);
      savedFiles.push({
        originalName: vf.safeName,
        storageKey: stored.storageKey,
        mimeType: vf.mimeType,
        size: stored.size,
        sha256: vf.sha256,
      });
    }

    const receiptId = `RCPT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const nextVersionNumber = existing ? existing.currentVersion + 1 : 1;

    const versionEntry = {
      versionNumber: nextVersionNumber,
      submittedAt: now,
      isLate,
      notes: notes || '',
      receiptId,
      files: savedFiles,
    };

    let submission;
    if (existing) {
      submission = await Submission.findOneAndUpdate(
        { _id: existing._id, currentVersion: existing.currentVersion },
        {
          $set: {
            status: isLate ? 'late' : 'submitted',
            currentVersion: nextVersionNumber,
            submittedAt: now,
            isLate,
          },
          $push: { versions: versionEntry },
        },
        { new: true }
      );
      if (!submission) {
        throw new ApiError(409, 'CONCURRENT_SUBMISSION', 'Another submission update was detected; please retry');
      }
    } else {
      submission = await Submission.create({
        student: student._id,
        assignment: assignment._id,
        course: course._id,
        status: isLate ? 'late' : 'submitted',
        currentVersion: 1,
        submittedAt: now,
        isLate,
        versions: [versionEntry],
      });
    }

    const plagiarismResult = await plagiarismService.checkSubmission({
      submissionId: submission._id,
      assignmentId: assignment._id,
      files: savedFiles,
    });
    submission.plagiarismCheck = plagiarismResult;
    await submission.save();

    const submittedIST = formatIST(now);
    await Promise.all([
      createNotification({
        recipient: student._id,
        type: 'submission_received',
        title: `Submission Received: ${assignment.title}`,
        message: `Version v${nextVersionNumber} (${receiptId}) recorded at ${submittedIST} IST.`,
        link: `/assignments/${assignment._id}`,
        io,
      }),
      sendEmail({
        to: student.email,
        subject: `[${course.code}] Submission Receipt (${receiptId})`,
        text: `Hello ${student.name},\n\nYour submission for "${assignment.title}" (v${nextVersionNumber}) was received at ${submittedIST} IST.\nReceipt ID: ${receiptId}\nStatus: ${isLate ? 'Late' : 'On Time'}\nFiles: ${savedFiles.map((f) => f.originalName).join(', ')}\n`,
      }),
    ]);

    return {
      submission,
      receipt: {
        receiptId,
        versionNumber: nextVersionNumber,
        submittedAt: now,
        isLate,
        files: savedFiles.map((f) => ({ originalName: f.originalName, size: f.size, sha256: f.sha256 })),
      },
    };
  } catch (err) {
    await Promise.all(savedFiles.map((f) => storageService.deleteFile(f.storageKey)));
    throw err;
  }
}

export async function getMySubmission(assignmentId, student) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  const enrollment = await Enrollment.findOne({
    student: student._id,
    course: assignment.course,
    status: 'active',
  });
  if (!enrollment) {
    throw new ApiError(403, 'NOT_ENROLLED', 'You are not enrolled in this course');
  }

  const submission = await Submission.findOne({
    student: student._id,
    assignment: assignment._id,
  }).lean();

  if (!submission) {
    return { submission: null, grade: null };
  }

  const grade = await Grade.findOne({ submission: submission._id, isPublished: true }).lean();
  return { submission, grade: grade || null };
}

export async function getAuthorizedSubmissionFile(submissionId, versionNumber, fileKey, user) {
  const submission = await Submission.findById(submissionId).populate('course', 'teacher');
  if (!submission) {
    throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  }

  const isAdmin = user.role === 'admin';
  const isOwnerStudent = submission.student.toString() === user._id.toString();
  const isCourseTeacher = submission.course?.teacher?.toString() === user._id.toString();

  if (!isAdmin && !isOwnerStudent && !isCourseTeacher) {
    throw new ApiError(403, 'FORBIDDEN', 'You are not authorized to access this submission file');
  }

  const version = submission.versions.find((v) => v.versionNumber === Number(versionNumber));
  if (!version) {
    throw new ApiError(404, 'VERSION_NOT_FOUND', 'Submission version not found');
  }

  const file = version.files.find((f) => f.storageKey === fileKey);
  if (!file) {
    throw new ApiError(404, 'FILE_NOT_FOUND', 'File not found in submission version');
  }

  const exists = await storageService.exists(file.storageKey);
  if (!exists) {
    throw new ApiError(404, 'FILE_MISSING', 'File missing from storage');
  }

  return {
    file,
    stream: storageService.createReadStream(file.storageKey),
  };
}
