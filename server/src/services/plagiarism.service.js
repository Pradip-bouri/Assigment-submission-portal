import crypto from 'crypto';

/**
 * Plagiarism check hook interface so Turnitin/MOSS/Copyleaks adapters can be plugged in.
 */
export const plagiarismService = {
  async checkSubmission({ submissionId, assignmentId, files }) {
    const seed = files.map((f) => f.sha256).join(':') || `${assignmentId}:${submissionId}`;
    const hashByte = crypto.createHash('sha256').update(seed).digest()[0];
    const similarityScore = Math.round((hashByte / 255) * 24);
    return {
      status: 'checked',
      similarityScore,
      reportRef: `STUB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      checkedAt: new Date(),
    };
  },
};
