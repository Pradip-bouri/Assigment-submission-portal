import mongoose from 'mongoose';

const rubricScoreSchema = new mongoose.Schema(
  {
    criterionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    criterion: { type: String, required: true },
    awardedMarks: { type: Number, required: true, min: 0 },
    comment: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const gradeSchema = new mongoose.Schema(
  {
    submission: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true, unique: true },
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rawMarks: { type: Number, required: true, min: 0 },
    latePenaltyApplied: { type: Number, default: 0, min: 0 },
    finalMarks: { type: Number, required: true, min: 0 },
    feedback: { type: String, trim: true, maxlength: 5000, default: '' },
    rubricScores: { type: [rubricScoreSchema], default: [] },
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

gradeSchema.index({ assignment: 1, isPublished: 1 });
gradeSchema.index({ student: 1, course: 1 });

export const Grade = mongoose.model('Grade', gradeSchema);
