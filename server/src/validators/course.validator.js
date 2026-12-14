import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const courseIdParamsSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid course ID'),
  }),
};

export const createCourseSchema = {
  body: z.object({
    name: z.string().trim().min(3, 'Course name must be at least 3 characters').max(120),
    code: z
      .string()
      .trim()
      .min(2)
      .max(20)
      .regex(/^[A-Za-z0-9-]+$/, 'Course code must be alphanumeric')
      .transform((val) => val.toUpperCase()),
    description: z.string().trim().max(2000).optional().default(''),
    semester: z.string().trim().min(2, 'Semester is required').max(40),
  }),
};

export const updateCourseSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid course ID'),
  }),
  body: z.object({
    name: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    semester: z.string().trim().min(2).max(40).optional(),
  }),
};

export const joinCourseSchema = {
  body: z.object({
    joinCode: z
      .string()
      .trim()
      .min(4, 'Join code is required')
      .max(20)
      .transform((val) => val.toUpperCase()),
  }),
};

export const inviteStudentSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid course ID'),
  }),
  body: z.object({
    email: z.string().trim().email('Valid student email is required').toLowerCase(),
  }),
};

export const createAnnouncementSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid course ID'),
  }),
  body: z.object({
    title: z.string().trim().min(2, 'Title is required').max(150),
    body: z.string().trim().min(2, 'Announcement body is required').max(5000),
  }),
};
