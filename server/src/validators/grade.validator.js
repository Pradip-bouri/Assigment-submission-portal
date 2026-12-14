import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const assignmentGradeParamsSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid assignment ID'),
  }),
};

export const gradeSubmissionSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid submission ID'),
  }),
  body: z.object({
    rawMarks: z.coerce.number().min(0, 'Marks cannot be negative').max(1000),
    feedback: z.string().trim().max(5000).optional().default(''),
    rubricScores: z
      .array(
        z.object({
          criterionId: z.string().regex(objectIdRegex, 'Invalid criterion ID'),
          criterion: z.string().trim().min(1),
          awardedMarks: z.coerce.number().min(0),
          comment: z.string().trim().max(500).optional().default(''),
        })
      )
      .optional()
      .default([]),
    publish: z.boolean().optional().default(false),
  }),
};
