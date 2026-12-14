import archiver from 'archiver';
import { Assignment } from '../models/Assignment.js';
import { Enrollment } from '../models/Enrollment.js';
import { Submission } from '../models/Submission.js';
import { Grade } from '../models/Grade.js';
import { ApiError } from '../middleware/errorHandler.js';
import { escapeCsvCell } from '../utils/sanitize.js';
import { formatIST } from '../utils/timezone.js';
import { assertCourseAccess } from './course.service.js';
import { storageService } from './storage.service.js';
import { logAudit } from './audit.service.js';
import { createNotification } from './notification.service.js';
import { sendEmail } from './email.service.js';

export async function listAssignmentSubmissions(assignmentId, query, user) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  await assertCourseAccess(assignment.course, user, { requireTeacherOrAdmin: true });

  const { page = 1, limit = 20, status = '', search = '' } = query;

  const [enrollments, submissions, grades] = await Promise.all([
    Enrollment.find({ course: assignment.course, status: 'active' })
      .populate('student', 'name email rollNumber department')
      .lean(),
    Submission.find({ assignment: assignment._id }).lean(),
    Grade.find({ assignment: assignment._id }).lean(),
  ]);

  const subByStudent = new Map(submissions.map((s) => [s.student.toString(), s]));
  const gradeBySubmission = new Map(grades.map((g) => [g.submission.toString(), g]));

  let rows = enrollments
    .filter((e) => e.student)
    .map((e) => {
      const sub = subByStudent.get(e.student._id.toString()) || null;
      const grade = sub ? gradeBySubmission.get(sub._id.toString()) || null : null;
      const derivedStatus = sub ? sub.status : 'not_submitted';
      return {
        student: e.student,
        submission: sub,
        grade,
        status: derivedStatus,
      };
    });

  if (status) {
    rows = rows.filter((r) => r.status === status);
  }

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.student.name?.toLowerCase().includes(q) ||
        r.student.email?.toLowerCase().includes(q) ||
        r.student.rollNumber?.toLowerCase().includes(q)
    );
  }

  const total = rows.length;
  const start = (page - 1) * limit;
  const items = rows.slice(start, start + limit);

  return {
    assignment,
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

function computeLatePenalty(assignment, submission, rawMarks) {
  if (!submission.isLate || assignment.latePolicy?.mode !== 'penalty') {
    return { latePenaltyApplied: 0, finalMarks: rawMarks };
  }
  const msLate = Math.max(0, new Date(submission.submittedAt) - new Date(assignment.dueDate));
  const daysLate = Math.max(1, Math.ceil(msLate / (24 * 60 * 60 * 1000)));
  const penaltyPct = Math.min(
    daysLate * (assignment.latePolicy.penaltyPercentPerDay || 0),
    assignment.latePolicy.maxPenaltyPercent ?? 100
  );
  const latePenaltyApplied = Number(((rawMarks * penaltyPct) / 100).toFixed(2));
  const finalMarks = Math.max(0, Number((rawMarks - latePenaltyApplied).toFixed(2)));
  return { latePenaltyApplied, finalMarks };
}

export async function gradeSubmission(submissionId, payload, teacher, ipAddress, io) {
  const submission = await Submission.findById(submissionId).populate('student', 'name email');
  if (!submission) {
    throw new ApiError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
  }

  const assignment = await Assignment.findOne({ _id: submission.assignment, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  const { course } = await assertCourseAccess(assignment.course, teacher, {
    requireTeacherOrAdmin: true,
  });

  if (payload.rawMarks > assignment.maxMarks) {
    throw new ApiError(
      400,
      'MARKS_EXCEED_MAX',
      `Awarded marks (${payload.rawMarks}) cannot exceed max marks (${assignment.maxMarks})`
    );
  }

  const { latePenaltyApplied, finalMarks } = computeLatePenalty(
    assignment,
    submission,
    payload.rawMarks
  );

  const existing = await Grade.findOne({ submission: submission._id });
  const before = existing
    ? { rawMarks: existing.rawMarks, finalMarks: existing.finalMarks, isPublished: existing.isPublished }
    : null;

  const shouldPublish = payload.publish || existing?.isPublished || false;

  const grade = await Grade.findOneAndUpdate(
    { submission: submission._id },
    {
      $set: {
        assignment: assignment._id,
        student: submission.student._id,
        course: course._id,
        gradedBy: teacher._id,
        rawMarks: payload.rawMarks,
        latePenaltyApplied,
        finalMarks,
        feedback: payload.feedback || '',
        rubricScores: payload.rubricScores || [],
        isPublished: shouldPublish,
        publishedAt: shouldPublish ? existing?.publishedAt || new Date() : null,
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  submission.status = 'graded';
  await submission.save();

  await logAudit({
    actor: teacher._id,
    action: existing ? 'grade_updated' : 'grade_created',
    entityType: 'Grade',
    entityId: grade._id,
    metadata: {
      submissionId: submission._id,
      studentEmail: submission.student.email,
      before,
      after: { rawMarks: grade.rawMarks, finalMarks: grade.finalMarks, isPublished: grade.isPublished },
    },
    ipAddress,
  });

  if (payload.publish && !existing?.isPublished) {
    await notifyPublishedGrade(grade, assignment, course, submission.student, io);
  }

  return { grade };
}

async function notifyPublishedGrade(grade, assignment, course, student, io) {
  await Promise.all([
    createNotification({
      recipient: student._id,
      type: 'grade_published',
      title: `Grade Published: ${assignment.title}`,
      message: `You scored ${grade.finalMarks} / ${assignment.maxMarks} in ${course.code}.`,
      link: `/assignments/${assignment._id}`,
      io,
    }),
    sendEmail({
      to: student.email,
      subject: `[${course.code}] Grade Published: ${assignment.title}`,
      text: `Hello ${student.name},\n\nYour grade for "${assignment.title}" has been published.\nScore: ${grade.finalMarks} / ${assignment.maxMarks}\nFeedback: ${grade.feedback || 'N/A'}\n`,
    }),
  ]);
}

export async function publishAssignmentGrades(assignmentId, teacher, ipAddress, io) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  const { course } = await assertCourseAccess(assignment.course, teacher, {
    requireTeacherOrAdmin: true,
  });

  const unpublished = await Grade.find({ assignment: assignment._id, isPublished: false }).populate(
    'student',
    'name email'
  );

  const now = new Date();
  await Grade.updateMany(
    { assignment: assignment._id, isPublished: false },
    { $set: { isPublished: true, publishedAt: now } }
  );

  await logAudit({
    actor: teacher._id,
    action: 'grade_published',
    entityType: 'Assignment',
    entityId: assignment._id,
    metadata: { publishedCount: unpublished.length },
    ipAddress,
  });

  await Promise.all(
    unpublished.map((g) => notifyPublishedGrade(g, assignment, course, g.student, io))
  );

  return { publishedCount: unpublished.length };
}

export async function exportGradesCsv(assignmentId, user) {
  const { assignment, items } = await listAssignmentSubmissions(
    assignmentId,
    { page: 1, limit: 10000 },
    user
  );

  const headers = [
    'Roll Number',
    'Student Name',
    'Email',
    'Status',
    'Submitted At (IST)',
    'Late',
    'Raw Marks',
    'Late Penalty',
    'Final Marks',
    'Max Marks',
    'Published',
    'Feedback',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of items) {
    const cells = [
      row.student.rollNumber || '',
      row.student.name,
      row.student.email,
      row.status,
      row.submission ? formatIST(row.submission.submittedAt) : '',
      row.submission ? (row.submission.isLate ? 'Yes' : 'No') : '',
      row.grade ? row.grade.rawMarks : '',
      row.grade ? row.grade.latePenaltyApplied : '',
      row.grade ? row.grade.finalMarks : '',
      assignment.maxMarks,
      row.grade ? (row.grade.isPublished ? 'Yes' : 'No') : 'No',
      row.grade ? row.grade.feedback : '',
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return {
    filename: `${assignment.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_grades.csv`,
    csv: lines.join('\n'),
  };
}

export async function streamBulkSubmissionsZip(assignmentId, user, res) {
  const assignment = await Assignment.findOne({ _id: assignmentId, isDeleted: false });
  if (!assignment) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');
  }

  await assertCourseAccess(assignment.course, user, { requireTeacherOrAdmin: true });

  const submissions = await Submission.find({ assignment: assignment._id })
    .populate('student', 'name rollNumber')
    .lean();

  const safeTitle = assignment.title.replace(/[^a-zA-Z0-9_-]/g, '_');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}_submissions.zip"`);

  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.pipe(res);

  for (const sub of submissions) {
    const latestVersion = sub.versions?.[sub.versions.length - 1];
    if (!latestVersion) continue;
    const folderName = `${sub.student?.rollNumber || sub.student?._id}_${(sub.student?.name || 'student').replace(/[^a-zA-Z0-9_-]/g, '_')}`;

    for (const file of latestVersion.files || []) {
      const exists = await storageService.exists(file.storageKey);
      if (exists) {
        archive.append(storageService.createReadStream(file.storageKey), {
          name: `${folderName}/${file.originalName}`,
        });
      }
    }
  }

  await archive.finalize();
}
