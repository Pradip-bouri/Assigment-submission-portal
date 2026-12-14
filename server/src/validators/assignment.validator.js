import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const parseJsonIfString = (val) => {
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
};

const parseBooleanIfString = (val) => {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return val;
};

const latePolicySchema = z.object({
  mode: z.enum(['allowed', 'penalty', 'blocked']).default('penalty'),
  penaltyPercentPerDay: z.coerce.number().min(0).max(100).default(10),
  maxPenaltyPercent: z.coerce.number().min(0).max(100).default(50),
});

const rubricItemSchema = z.object({
  criterion: z.string().trim().min(1).max(150),
  maxMarks: z.coerce.number().min(0).max(1000),
  description: z.string().trim().max(500).optional().default(''),
});

const allowedTypeEnum = z.enum(['pdf', 'docx', 'zip', 'image', 'code']);

export const courseIdAssignmentParamsSchema = {
  params: z.object({
    courseId: z.string().regex(objectIdRegex, 'Invalid course ID'),
  }),
};

export const assignmentIdParamsSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
  }),
};

export const attachmentDownloadParamsSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
    fileKey: z.string().min(3).max(150),
  }),
};

export const createAssignmentSchema = {
  params: z.object({
    courseId: z.string().regex(objectIdRegex, 'Invalid course ID'),
  }),
  body: z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    description: z.string().trim().min(3, 'Description is required').max(20000),
    dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid dueDate is required'),
    maxMarks: z.coerce.number().min(1).max(1000),
    allowedFileTypes: z
      .preprocess(parseJsonIfString, z.array(allowedTypeEnum).min(1))
      .default(['pdf', 'zip']),
    maxFileSizeBytes: z.coerce
      .number()
      .int()
      .min(1024)
      .max(25 * 1024 * 1024)
      .default(10 * 1024 * 1024),
    latePolicy: z.preprocess(parseJsonIfString, latePolicySchema).default({
      mode: 'penalty',
      penaltyPercentPerDay: 10,
      maxPenaltyPercent: 50,
    }),
    rubric: z.preprocess(parseJsonIfString, z.array(rubricItemSchema)).optional().default([]),
    status: z.enum(['draft', 'published']).default('draft'),
  }),
};

export const updateAssignmentSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
  }),
  body: z.object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(3).max(20000).optional(),
    dueDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Valid dueDate is required')
      .optional(),
    maxMarks: z.coerce.number().min(1).max(1000).optional(),
    allowedFileTypes: z.preprocess(parseJsonIfString, z.array(allowedTypeEnum).min(1)).optional(),
    maxFileSizeBytes: z.coerce
      .number()
      .int()
      .min(1024)
      .max(25 * 1024 * 1024)
      .optional(),
    latePolicy: z.preprocess(parseJsonIfString, latePolicySchema).optional(),
    rubric: z.preprocess(parseJsonIfString, z.array(rubricItemSchema)).optional(),
    status: z.enum(['draft', 'published']).optional(),
    confirmSafeguard: z.preprocess(parseBooleanIfString, z.boolean()).optional().default(false),
  }),
};
