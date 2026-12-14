import cron from 'node-cron';
import { Assignment } from '../models/Assignment.js';
import { Enrollment } from '../models/Enrollment.js';
import { Submission } from '../models/Submission.js';
import { formatIST } from '../utils/timezone.js';
import { createBulkNotifications } from '../services/notification.service.js';
import { sendEmail } from '../services/email.service.js';

/**
 * Finds published assignments due within the next 24h and reminds enrolled students
 * who have not yet submitted.
 */
export async function runDeadlineReminderSweep(io = null) {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const dueSoon = await Assignment.find({
    status: 'published',
    isDeleted: false,
    reminderSent24h: false,
    dueDate: { $gt: now, $lte: in24Hours },
  }).populate('course', 'name code isDeleted');

  let remindersSent = 0;

  for (const assignment of dueSoon) {
    if (!assignment.course || assignment.course.isDeleted) continue;

    const [enrollments, submittedRows] = await Promise.all([
      Enrollment.find({ course: assignment.course._id, status: 'active' })
        .populate('student', 'name email')
        .lean(),
      Submission.find({ assignment: assignment._id }).select('student').lean(),
    ]);

    const submittedSet = new Set(submittedRows.map((s) => s.student.toString()));
    const pendingStudents = enrollments
      .filter((e) => e.student && !submittedSet.has(e.student._id.toString()))
      .map((e) => e.student);

    if (pendingStudents.length > 0) {
      const dueIST = formatIST(assignment.dueDate);
      await createBulkNotifications({
        recipients: pendingStudents.map((s) => s._id),
        type: 'deadline_24h',
        title: `Deadline in < 24h: ${assignment.title}`,
        message: `${assignment.course.code} assignment is due on ${dueIST} IST.`,
        link: `/assignments/${assignment._id}`,
        io,
      });

      await Promise.all(
        pendingStudents.map((s) =>
          sendEmail({
            to: s.email,
            subject: `[${assignment.course.code}] 24h Reminder: ${assignment.title}`,
            text: `Hello ${s.name},\n\nReminder: "${assignment.title}" in ${assignment.course.name} is due at ${dueIST} IST.\nPlease submit your work before the deadline.\n`,
          })
        )
      );
      remindersSent += pendingStudents.length;
    }

    assignment.reminderSent24h = true;
    await assignment.save();
  }

  return { assignmentsChecked: dueSoon.length, remindersSent };
}

export function startDeadlineReminderJob(io = null) {
  return cron.schedule('*/15 * * * *', () => {
    runDeadlineReminderSweep(io).catch((err) => {
      console.error('Deadline reminder cron failed:', err);
    });
  });
}
