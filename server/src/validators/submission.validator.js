import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const assignmentSubmissionParamsSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
  }),
};

export const submitWorkSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
  }),
  body: z.object({
    notes: z.string().trim().max(1000).optional().default(''),
  }),
};

export const submissionFileParamsSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid submission ID'),
    version: z.coerce.number().int().min(1),
    fileKey: z.string().min(3).max(150),
  }),
  query: z.object({
    inline: z.enum(['true', 'false']).optional().default('false'),
  }),
};

export const listSubmissionsQuerySchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
  }),
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z
      .enum(['', 'submitted', 'late', 'not_submitted', 'graded'])
      .optional()
      .default(''),
    search: z.string().trim().max(100).optional().default(''),
  }),
};
