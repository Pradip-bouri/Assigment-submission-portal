import crypto from 'crypto';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Assignment } from '../models/Assignment.js';
import { User } from '../models/User.js';
import { ApiError } from '../middleware/errorHandler.js';
import { sanitizeRichText } from '../utils/sanitize.js';
import { logAudit } from './audit.service.js';
import { createBulkNotifications } from './notification.service.js';

function generateJoinCode(courseCode) {
  const prefix = courseCode.replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

export async function assertCourseAccess(courseId, user, { requireTeacherOrAdmin = false } = {}) {
  const course = await Course.findOne({ _id: courseId, isDeleted: false }).populate(
    'teacher',
    'name email department'
  );
  if (!course) {
    throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course not found');
  }

  const isAdmin = user.role === 'admin';
  const isCourseTeacher = course.teacher?._id?.toString() === user._id.toString();

  if (requireTeacherOrAdmin) {
    if (!isAdmin && !isCourseTeacher) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the course instructor or admin can perform this action');
    }
    return { course, isOwnerOrAdmin: true };
  }

  if (isAdmin || isCourseTeacher) {
    return { course, isOwnerOrAdmin: true };
  }

  const enrollment = await Enrollment.findOne({
    student: user._id,
    course: course._id,
    status: 'active',
  });
  if (!enrollment) {
    throw new ApiError(403, 'NOT_ENROLLED', 'You are not enrolled in this course');
  }

  return { course, isOwnerOrAdmin: false };
}

export async function listCourses(user) {
  let courses = [];

  if (user.role === 'admin') {
    courses = await Course.find({ isDeleted: false })
      .populate('teacher', 'name email department')
      .sort({ createdAt: -1 })
      .lean();
  } else if (user.role === 'teacher') {
    courses = await Course.find({ teacher: user._id, isDeleted: false })
      .populate('teacher', 'name email department')
      .sort({ createdAt: -1 })
      .lean();
  } else {
    const enrollments = await Enrollment.find({ student: user._id, status: 'active' }).select('course');
    const courseIds = enrollments.map((e) => e.course);
    courses = await Course.find({ _id: { $in: courseIds }, isDeleted: false })
      .populate('teacher', 'name email department')
      .sort({ createdAt: -1 })
      .lean();
  }

  const courseIds = courses.map((c) => c._id);
  const [enrollmentCounts, assignmentCounts] = await Promise.all([
    Enrollment.aggregate([
      { $match: { course: { $in: courseIds }, status: 'active' } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Assignment.aggregate([
      {
        $match: {
          course: { $in: courseIds },
          isDeleted: false,
          ...(user.role === 'student' ? { status: 'published' } : {}),
        },
      },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  ]);

  const enrollMap = new Map(enrollmentCounts.map((e) => [e._id.toString(), e.count]));
  const assignMap = new Map(assignmentCounts.map((a) => [a._id.toString(), a.count]));

  return courses.map((c) => ({
    ...c,
    enrolledCount: enrollMap.get(c._id.toString()) || 0,
    assignmentCount: assignMap.get(c._id.toString()) || 0,
  }));
}

export async function createCourse(payload, user) {
  const existingCode = await Course.findOne({ code: payload.code, isDeleted: false });
  if (existingCode) {
    throw new ApiError(409, 'DUPLICATE_COURSE_CODE', `Course code ${payload.code} already exists`);
  }

  const joinCode = generateJoinCode(payload.code);
  const course = await Course.create({
    name: payload.name,
    code: payload.code,
    description: payload.description || '',
    semester: payload.semester,
    joinCode,
    teacher: user._id,
  });

  return Course.findById(course._id).populate('teacher', 'name email department');
}

export async function getCourseDetail(courseId, user) {
  const { course, isOwnerOrAdmin } = await assertCourseAccess(courseId, user);

  const assignmentFilter = {
    course: course._id,
    isDeleted: false,
    ...(isOwnerOrAdmin ? {} : { status: 'published' }),
  };

  const [enrollments, assignments] = await Promise.all([
    Enrollment.find({ course: course._id, status: 'active' })
      .populate('student', 'name email rollNumber department semester')
      .sort({ createdAt: 1 })
      .lean(),
    Assignment.find(assignmentFilter).sort({ dueDate: 1 }).lean(),
  ]);

  const courseObj = course.toObject();
  courseObj.announcements = [...(courseObj.announcements || [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  return {
    course: courseObj,
    enrolledStudents: enrollments.map((e) => ({
      enrollmentId: e._id,
      enrolledBy: e.enrolledBy,
      enrolledAt: e.createdAt,
      ...e.student,
    })),
    assignments,
  };
}

export async function updateCourse(courseId, payload, user) {
  const { course } = await assertCourseAccess(courseId, user, { requireTeacherOrAdmin: true });

  if (payload.name !== undefined) course.name = payload.name;
  if (payload.description !== undefined) course.description = payload.description;
  if (payload.semester !== undefined) course.semester = payload.semester;

  await course.save();
  return Course.findById(course._id).populate('teacher', 'name email department');
}

export async function deleteCourse(courseId, user, ipAddress, io) {
  const { course } = await assertCourseAccess(courseId, user, { requireTeacherOrAdmin: true });

  course.isDeleted = true;
  course.deletedAt = new Date();
  await course.save();

  const activeEnrollments = await Enrollment.find({ course: course._id, status: 'active' }).select('student');
  const studentIds = activeEnrollments.map((e) => e.student);

  await Promise.all([
    logAudit({
      actor: user._id,
      action: 'course_deleted',
      entityType: 'Course',
      entityId: course._id,
      metadata: { code: course.code, name: course.name, affectedStudents: studentIds.length },
      ipAddress,
    }),
    createBulkNotifications({
      recipients: studentIds,
      type: 'course_deleted',
      title: `Course Archived: ${course.code}`,
      message: `${course.name} (${course.code}) has been archived by ${user.name}.`,
      link: '/courses',
      io,
    }),
  ]);

  return { deleted: true, id: course._id.toString() };
}

export async function joinCourseByCode(joinCode, student) {
  const course = await Course.findOne({ joinCode: joinCode.toUpperCase(), isDeleted: false }).populate(
    'teacher',
    'name email'
  );
  if (!course) {
    throw new ApiError(404, 'INVALID_JOIN_CODE', 'No active course matches that join code');
  }

  const existing = await Enrollment.findOne({ student: student._id, course: course._id });
  if (existing) {
    if (existing.status === 'active') {
      throw new ApiError(409, 'ALREADY_ENROLLED', `You are already enrolled in ${course.code}`);
    }
    existing.status = 'active';
    existing.enrolledBy = 'self_code';
    await existing.save();
  } else {
    await Enrollment.create({
      student: student._id,
      course: course._id,
      enrolledBy: 'self_code',
      status: 'active',
    });
  }

  return { course };
}

export async function inviteStudentToCourse(courseId, studentEmail, actor) {
  const { course } = await assertCourseAccess(courseId, actor, { requireTeacherOrAdmin: true });

  const student = await User.findOne({ email: studentEmail, role: 'student', isDeleted: false });
  if (!student) {
    throw new ApiError(404, 'STUDENT_NOT_FOUND', 'No active student found with that email address');
  }

  const existing = await Enrollment.findOne({ student: student._id, course: course._id });
  if (existing && existing.status === 'active') {
    throw new ApiError(409, 'ALREADY_ENROLLED', `${student.name} is already enrolled in this course`);
  }

  if (existing) {
    existing.status = 'active';
    existing.enrolledBy = 'teacher_invite';
    await existing.save();
  } else {
    await Enrollment.create({
      student: student._id,
      course: course._id,
      enrolledBy: 'teacher_invite',
      status: 'active',
    });
  }

  return {
    student: {
      _id: student._id,
      name: student.name,
      email: student.email,
      rollNumber: student.rollNumber,
    },
  };
}

export async function postAnnouncement(courseId, payload, actor, io) {
  const { course } = await assertCourseAccess(courseId, actor, { requireTeacherOrAdmin: true });

  const cleanBody = sanitizeRichText(payload.body);
  course.announcements.push({
    title: payload.title,
    body: cleanBody,
    author: actor._id,
  });
  await course.save();

  const enrollments = await Enrollment.find({ course: course._id, status: 'active' }).select('student');
  await createBulkNotifications({
    recipients: enrollments.map((e) => e.student),
    type: 'course_announcement',
    title: `${course.code}: ${payload.title}`,
    message: `New announcement posted by ${actor.name}.`,
    link: `/courses/${course._id}`,
    io,
  });

  const latest = course.announcements[course.announcements.length - 1];
  return latest;
}
