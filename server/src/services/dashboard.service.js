import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Assignment } from '../models/Assignment.js';
import { Submission } from '../models/Submission.js';
import { Grade } from '../models/Grade.js';
import { AuditLog } from '../models/AuditLog.js';

export async function getStudentDashboard(studentId) {
  const enrollments = await Enrollment.find({ student: studentId, status: 'active' }).select('course');
  const courseIds = enrollments.map((e) => e.course);

  const [courses, assignments, submissions, grades] = await Promise.all([
    Course.find({ _id: { $in: courseIds }, isDeleted: false }).select('_id name code').lean(),
    Assignment.find({ course: { $in: courseIds }, status: 'published', isDeleted: false })
      .populate('course', 'name code')
      .sort({ dueDate: 1 })
      .lean(),
    Submission.find({ student: studentId }).lean(),
    Grade.find({ student: studentId, isPublished: true })
      .populate('assignment', 'title maxMarks')
      .populate('course', 'code name')
      .sort({ publishedAt: -1 })
      .lean(),
  ]);

  const activeCourseIds = new Set(courses.map((c) => c._id.toString()));
  const activeAssignments = assignments.filter((a) => activeCourseIds.has(a.course?._id?.toString()));
  const subMap = new Map(submissions.map((s) => [s.assignment.toString(), s]));

  let pendingCount = 0;
  let submittedCount = 0;
  const now = Date.now();
  const upcomingDeadlines = [];

  for (const a of activeAssignments) {
    const sub = subMap.get(a._id.toString()) || null;
    if (sub) {
      submittedCount += 1;
    } else {
      pendingCount += 1;
    }

    if (new Date(a.dueDate).getTime() >= now || !sub) {
      upcomingDeadlines.push({
        _id: a._id,
        title: a.title,
        courseCode: a.course?.code,
        courseName: a.course?.name,
        dueDate: a.dueDate,
        maxMarks: a.maxMarks,
        submissionStatus: sub ? sub.status : 'not_submitted',
      });
    }
  }

  let averageScorePct = null;
  if (grades.length > 0) {
    const pctSum = grades.reduce((acc, g) => {
      const max = g.assignment?.maxMarks || 100;
      return acc + (g.finalMarks / max) * 100;
    }, 0);
    averageScorePct = Number((pctSum / grades.length).toFixed(1));
  }

  return {
    stats: {
      enrolledCoursesCount: courses.length,
      pendingCount,
      submittedCount,
      gradedCount: grades.length,
      averageScorePct,
    },
    upcomingDeadlines: upcomingDeadlines.slice(0, 8),
    recentGrades: grades.slice(0, 6),
  };
}

export async function getTeacherDashboard(teacherId) {
  const courses = await Course.find({ teacher: teacherId, isDeleted: false }).lean();
  const courseIds = courses.map((c) => c._id);
  const courseMap = new Map(courses.map((c) => [c._id.toString(), c]));

  const [assignments, enrollments, submissions, grades] = await Promise.all([
    Assignment.find({ course: { $in: courseIds }, isDeleted: false }).sort({ createdAt: -1 }).lean(),
    Enrollment.aggregate([
      { $match: { course: { $in: courseIds }, status: 'active' } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Submission.find({ course: { $in: courseIds } })
      .populate('student', 'name rollNumber')
      .populate('assignment', 'title maxMarks')
      .sort({ submittedAt: -1 })
      .lean(),
    Grade.find({ course: { $in: courseIds } }).lean(),
  ]);

  const enrollCountByCourse = new Map(enrollments.map((e) => [e._id.toString(), e.count]));
  const awaitingGrading = submissions.filter((s) => s.status !== 'graded');

  const assignmentRates = assignments.slice(0, 8).map((a) => {
    const course = courseMap.get(a.course.toString());
    const expected = enrollCountByCourse.get(a.course.toString()) || 0;
    const subs = submissions.filter((s) => s.assignment?._id?.toString() === a._id.toString());
    const aGrades = grades.filter((g) => g.assignment.toString() === a._id.toString());
    const avgScorePct =
      aGrades.length > 0
        ? Number(
            (
              (aGrades.reduce((sum, g) => sum + g.finalMarks, 0) / (aGrades.length * a.maxMarks)) *
              100
            ).toFixed(1)
          )
        : 0;

    return {
      assignmentId: a._id,
      name: a.title.length > 18 ? `${a.title.slice(0, 18)}…` : a.title,
      courseCode: course?.code || '',
      submitted: subs.length,
      expected,
      ratePct: expected > 0 ? Math.min(100, Math.round((subs.length / expected) * 100)) : 0,
      avgScorePct,
    };
  });

  return {
    stats: {
      coursesCount: courses.length,
      assignmentsCount: assignments.length,
      awaitingGradingCount: awaitingGrading.length,
      totalSubmissions: submissions.length,
    },
    awaitingGrading: awaitingGrading.slice(0, 10),
    assignmentRates,
  };
}

export async function getAdminDashboard() {
  const [totalStudents, totalTeachers, totalAdmins, totalCourses, totalAssignments, totalSubmissions, recentActivity] =
    await Promise.all([
      User.countDocuments({ role: 'student', isDeleted: false }),
      User.countDocuments({ role: 'teacher', isDeleted: false }),
      User.countDocuments({ role: 'admin', isDeleted: false }),
      Course.countDocuments({ isDeleted: false }),
      Assignment.countDocuments({ isDeleted: false }),
      Submission.countDocuments({}),
      AuditLog.find({}).populate('actor', 'name email role').sort({ createdAt: -1 }).limit(15).lean(),
    ]);

  return {
    stats: {
      totalUsers: totalStudents + totalTeachers + totalAdmins,
      totalStudents,
      totalTeachers,
      totalCourses,
      totalAssignments,
      totalSubmissions,
    },
    usersByRole: [
      { role: 'Students', count: totalStudents },
      { role: 'Teachers', count: totalTeachers },
      { role: 'Admins', count: totalAdmins },
    ],
    recentActivity,
  };
}
