import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    enrolledBy: {
      type: String,
      enum: ['self_code', 'teacher_invite', 'admin'],
      default: 'self_code',
    },
    status: {
      type: String,
      enum: ['active', 'dropped'],
      default: 'active',
    },
  },
  { timestamps: true }
);

enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ course: 1, status: 1 });

export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
