import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    storageKey: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { _id: false }
);

const rubricCriterionSchema = new mongoose.Schema(
  {
    criterion: { type: String, required: true, trim: true, maxlength: 150 },
    maxMarks: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: true }
);

const assignmentSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 20000 },
    attachments: { type: [attachmentSchema], default: [] },
    dueDate: { type: Date, required: true },
    maxMarks: { type: Number, required: true, min: 1, max: 1000 },
    allowedFileTypes: {
      type: [String],
      enum: ['pdf', 'docx', 'zip', 'image', 'code'],
      default: ['pdf', 'zip'],
    },
    maxFileSizeBytes: { type: Number, required: true, default: 10 * 1024 * 1024 },
    latePolicy: {
      mode: {
        type: String,
        enum: ['allowed', 'penalty', 'blocked'],
        default: 'penalty',
      },
      penaltyPercentPerDay: { type: Number, min: 0, max: 100, default: 10 },
      maxPenaltyPercent: { type: Number, min: 0, max: 100, default: 50 },
    },
    rubric: { type: [rubricCriterionSchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
    reminderSent24h: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

assignmentSchema.index({ course: 1, status: 1, isDeleted: 1 });
assignmentSchema.index({ dueDate: 1, status: 1 });

export const Assignment = mongoose.model('Assignment', assignmentSchema);
