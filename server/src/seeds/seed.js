import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Assignment } from '../models/Assignment.js';
import { Submission } from '../models/Submission.js';
import { Grade } from '../models/Grade.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';

export async function seedDatabase({ clean = true } = {}) {
  if (clean) {
    await Promise.all([
      AuditLog.deleteMany({}),
      Notification.deleteMany({}),
      Grade.deleteMany({}),
      Submission.deleteMany({}),
      Assignment.deleteMany({}),
      Enrollment.deleteMany({}),
      Course.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const admin = await User.create({
    name: 'Dr. Ananya Sharma',
    email: 'admin@uniportal.edu',
    passwordHash,
    role: 'admin',
    department: 'Computer Science & Engineering',
  });

  const teacher1 = await User.create({
    name: 'Prof. Vikram Rao',
    email: 'vikram.rao@uniportal.edu',
    passwordHash,
    role: 'teacher',
    department: 'Computer Science & Engineering',
  });

  const teacher2 = await User.create({
    name: 'Prof. Meera Nair',
    email: 'meera.nair@uniportal.edu',
    passwordHash,
    role: 'teacher',
    department: 'Software Engineering',
  });

  const studentsData = Array.from({ length: 10 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return {
      name: `Student ${num}`,
      email: `student${num}@uniportal.edu`,
      passwordHash,
      role: 'student',
      rollNumber: `CSE2026${num}`,
      department: idx < 6 ? 'Computer Science & Engineering' : 'Software Engineering',
      semester: 5,
    };
  });

  const students = await User.insertMany(studentsData);

  const courses = await Course.insertMany([
    {
      name: 'Software Engineering & Architecture',
      code: 'CS301',
      description: 'Software lifecycle, requirements engineering, UML modeling, design patterns, and testing.',
      semester: 'Fall 2026',
      joinCode: 'CS301FALL',
      teacher: teacher1._id,
      announcements: [
        {
          title: 'Welcome to CS301',
          body: '<p>Please review the syllabus and submit Assignment 1 before the deadline.</p>',
          author: teacher1._id,
        },
      ],
    },
    {
      name: 'Database Management Systems',
      code: 'CS302',
      description: 'Relational modeling, SQL, indexing, transactions, and NoSQL document databases.',
      semester: 'Fall 2026',
      joinCode: 'CS302FALL',
      teacher: teacher1._id,
      announcements: [],
    },
    {
      name: 'Web Engineering & Security',
      code: 'SE305',
      description: 'Modern full-stack web architectures, REST APIs, authentication, and OWASP hardening.',
      semester: 'Fall 2026',
      joinCode: 'SE305FALL',
      teacher: teacher2._id,
      announcements: [],
    },
  ]);

  // Enroll all 10 students in Course 1, first 6 in Course 2, last 6 in Course 3
  const enrollments = [];
  for (const s of students) {
    enrollments.push({ student: s._id, course: courses[0]._id, enrolledBy: 'self_code', status: 'active' });
  }
  for (const s of students.slice(0, 6)) {
    enrollments.push({ student: s._id, course: courses[1]._id, enrolledBy: 'self_code', status: 'active' });
  }
  for (const s of students.slice(4)) {
    enrollments.push({ student: s._id, course: courses[2]._id, enrolledBy: 'teacher_invite', status: 'active' });
  }
  await Enrollment.insertMany(enrollments);

  const now = Date.now();
  const days = (n) => new Date(now + n * 24 * 60 * 60 * 1000);

  const assignments = await Assignment.insertMany([
    {
      course: courses[0]._id,
      createdBy: teacher1._id,
      title: 'SRS & System Architecture Specification',
      description:
        '<p>Prepare a complete Software Requirements Specification (SRS) including use-case and ER diagrams.</p>',
      dueDate: days(4),
      maxMarks: 100,
      allowedFileTypes: ['pdf', 'docx'],
      maxFileSizeBytes: 10 * 1024 * 1024,
      latePolicy: { mode: 'penalty', penaltyPercentPerDay: 10, maxPenaltyPercent: 50 },
      rubric: [
        { criterion: 'Functional Requirements', maxMarks: 40, description: 'Clarity & completeness' },
        { criterion: 'Architecture & Diagrams', maxMarks: 40, description: 'UML / ER correctness' },
        { criterion: 'Formatting & Citations', maxMarks: 20, description: 'IEEE 830 structure' },
      ],
      status: 'published',
    },
    {
      course: courses[0]._id,
      createdBy: teacher1._id,
      title: 'Design Patterns Lab Implementation',
      description: '<p>Implement Strategy, Observer, and Factory patterns with unit tests.</p>',
      dueDate: days(-2),
      maxMarks: 50,
      allowedFileTypes: ['zip', 'code', 'pdf'],
      maxFileSizeBytes: 15 * 1024 * 1024,
      latePolicy: { mode: 'allowed', penaltyPercentPerDay: 0, maxPenaltyPercent: 0 },
      status: 'published',
    },
    {
      course: courses[1]._id,
      createdBy: teacher1._id,
      title: 'Indexing & Query Optimization Report',
      description: '<p>Analyze B-Tree vs Hash indexes using EXPLAIN plans.</p>',
      dueDate: days(7),
      maxMarks: 100,
      allowedFileTypes: ['pdf'],
      maxFileSizeBytes: 10 * 1024 * 1024,
      latePolicy: { mode: 'blocked', penaltyPercentPerDay: 0, maxPenaltyPercent: 0 },
      status: 'published',
    },
    {
      course: courses[2]._id,
      createdBy: teacher2._id,
      title: 'OWASP Top 10 Threat Model (Draft)',
      description: '<p>Draft assignment for threat modeling a REST API.</p>',
      dueDate: days(10),
      maxMarks: 100,
      allowedFileTypes: ['pdf', 'docx'],
      maxFileSizeBytes: 10 * 1024 * 1024,
      latePolicy: { mode: 'penalty', penaltyPercentPerDay: 10, maxPenaltyPercent: 40 },
      status: 'draft',
    },
  ]);

  // Create sample file on disk for seeded submission so preview/download works out of the box
  fs.mkdirSync(env.resolvedUploadDir, { recursive: true });
  const samplePdfName = 'seed-sample-srs.pdf';
  const samplePdfBytes = Buffer.from(
    '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
    'utf8'
  );
  fs.writeFileSync(`${env.resolvedUploadDir}/${samplePdfName}`, samplePdfBytes);
  const sha256 = crypto.createHash('sha256').update(samplePdfBytes).digest('hex');

  const sub1 = await Submission.create({
    student: students[0]._id,
    assignment: assignments[0]._id,
    course: courses[0]._id,
    status: 'graded',
    currentVersion: 1,
    submittedAt: new Date(now - 3600 * 1000),
    isLate: false,
    plagiarismCheck: { status: 'checked', similarityScore: 8, reportRef: 'STUB-001', checkedAt: new Date() },
    versions: [
      {
        versionNumber: 1,
        submittedAt: new Date(now - 3600 * 1000),
        isLate: false,
        notes: 'Initial SRS submission',
        receiptId: 'RCPT-SEED-001',
        files: [
          {
            originalName: 'SRS_Student01.pdf',
            storageKey: samplePdfName,
            mimeType: 'application/pdf',
            size: samplePdfBytes.length,
            sha256,
          },
        ],
      },
    ],
  });

  await Submission.create({
    student: students[1]._id,
    assignment: assignments[0]._id,
    course: courses[0]._id,
    status: 'submitted',
    currentVersion: 1,
    submittedAt: new Date(now - 1800 * 1000),
    isLate: false,
    plagiarismCheck: { status: 'checked', similarityScore: 12, reportRef: 'STUB-002', checkedAt: new Date() },
    versions: [
      {
        versionNumber: 1,
        submittedAt: new Date(now - 1800 * 1000),
        isLate: false,
        notes: 'Ready for review',
        receiptId: 'RCPT-SEED-002',
        files: [
          {
            originalName: 'SRS_Student02.pdf',
            storageKey: samplePdfName,
            mimeType: 'application/pdf',
            size: samplePdfBytes.length,
            sha256,
          },
        ],
      },
    ],
  });

  await Grade.create({
    submission: sub1._id,
    assignment: assignments[0]._id,
    student: students[0]._id,
    course: courses[0]._id,
    gradedBy: teacher1._id,
    rawMarks: 88,
    latePenaltyApplied: 0,
    finalMarks: 88,
    feedback: 'Well-structured SRS with clear diagrams. Minor detail missing in non-functional scalability metrics.',
    isPublished: true,
    publishedAt: new Date(),
  });

  await Notification.create({
    recipient: students[0]._id,
    type: 'grade_published',
    title: 'Grade Published: SRS & System Architecture Specification',
    message: 'You scored 88 / 100 in CS301.',
    link: `/assignments/${assignments[0]._id}`,
  });

  await AuditLog.create({
    actor: admin._id,
    action: 'grade_published',
    entityType: 'Grade',
    entityId: sub1._id,
    metadata: { note: 'Seeded initial published grade' },
  });

  return {
    admin,
    teachers: [teacher1, teacher2],
    students,
    courses,
    assignments,
  };
}

export async function seedIfEmpty() {
  const count = await User.countDocuments();
  if (count === 0) {
    await seedDatabase({ clean: false });
    console.log('Development database auto-seeded with sample users, courses, assignments, and submissions.');
  }
}

// Run CLI seed when invoked directly via `node src/seeds/seed.js`
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  (async () => {
    try {
      const { inMemory } = await connectDB();
      const result = await seedDatabase({ clean: true });
      console.log(
        `Seeded: 1 admin, ${result.teachers.length} teachers, ${result.students.length} students, ${result.courses.length} courses, ${result.assignments.length} assignments.`
      );
      if (inMemory) {
        console.log(
          'Note: Seeded into temporary in-memory MongoDB because MONGO_URI was unreachable. Set MONGO_URI in .env for persistent storage.'
        );
      }
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Seed failed:', err);
      process.exit(1);
    }
  })();
}
