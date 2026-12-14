import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { StudentSubmissionPanel } from '../components/submissions/StudentSubmissionPanel.jsx';

vi.mock('../api/submissions.api.js', () => ({
  submissionsApi: {
    getMySubmission: vi.fn().mockResolvedValue({
      submission: {
        _id: 'sub1',
        currentVersion: 1,
        status: 'graded',
        versions: [
          {
            versionNumber: 1,
            submittedAt: '2026-12-10T10:00:00Z',
            isLate: false,
            receiptId: 'RCPT-1234',
            files: [{ originalName: 'lab1.pdf', storageKey: 'k1.pdf', mimeType: 'application/pdf', size: 1024 }],
          },
        ],
      },
      grade: {
        rawMarks: 92,
        latePenaltyApplied: 0,
        finalMarks: 92,
        feedback: 'Great architecture diagram.',
        rubricScores: [],
      },
    }),
  },
}));

describe('StudentSubmissionPanel', () => {
  it('displays submission version history and published grade feedback', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <StudentSubmissionPanel
          assignment={{
            _id: 'a1',
            maxMarks: 100,
            dueDate: '2026-12-20T10:00:00Z',
            allowedFileTypes: ['pdf'],
            maxFileSizeBytes: 10 * 1024 * 1024,
            latePolicy: { mode: 'penalty' },
          }}
        />
      </QueryClientProvider>
    );

    expect(await screen.findByText(/92 \/ 100/)).toBeInTheDocument();
    expect(screen.getByText(/great architecture diagram/i)).toBeInTheDocument();
    expect(screen.getByText('RCPT-1234')).toBeInTheDocument();
    expect(screen.getByText('lab1.pdf')).toBeInTheDocument();
  });
});
