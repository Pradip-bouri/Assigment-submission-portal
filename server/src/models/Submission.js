import mongoose from 'mongoose';

const submittedFileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    storageKey: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    sha256: { type: String, required: true },
  },
  { _id: false }
);

const submissionVersionSchema = new mongoose.Schema(
  {
    versionNumber: { type: Number, required: true },
    submittedAt: { type: Date, required: true },
    isLate: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    receiptId: { type: String, required: true },
    files: { type: [submittedFileSchema], required: true },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    status: {
      type: String,
      enum: ['submitted', 'late', 'graded'],
      default: 'submitted',
    },
    currentVersion: { type: Number, default: 1 },
    submittedAt: { type: Date, required: true },
    isLate: { type: Boolean, default: false },
    plagiarismCheck: {
      status: {
        type: String,
        enum: ['pending', 'checked', 'skipped'],
        default: 'pending',
      },
      similarityScore: { type: Number, min: 0, max: 100, default: null },
      reportRef: { type: String, default: null },
      checkedAt: { type: Date, default: null },
    },
    versions: { type: [submissionVersionSchema], default: [] },
  },
  { timestamps: true }
);

submissionSchema.index({ student: 1, assignment: 1 }, { unique: true });
submissionSchema.index({ assignment: 1, status: 1 });
submissionSchema.index({ course: 1, student: 1 });

export const Submission = mongoose.model('Submission', submissionSchema);
