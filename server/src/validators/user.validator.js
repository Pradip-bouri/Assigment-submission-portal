import { z } from 'zod';

export const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    rollNumber: z.string().trim().max(40).optional(),
    department: z.string().trim().max(80).optional(),
    semester: z.coerce.number().int().min(1).max(12).nullable().optional(),
  }),
};

export const listUsersQuerySchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    role: z.enum(['admin', 'teacher', 'student', '']).optional().default(''),
    search: z.string().trim().max(100).optional().default(''),
  }),
};

export const updateRoleSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID'),
  }),
  body: z.object({
    role: z.enum(['admin', 'teacher', 'student']),
  }),
};

export const userIdParamsSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID'),
  }),
};

export const auditLogsQuerySchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    entityType: z.enum(['Grade', 'Course', 'Assignment', 'User', '']).optional().default(''),
  }),
};
