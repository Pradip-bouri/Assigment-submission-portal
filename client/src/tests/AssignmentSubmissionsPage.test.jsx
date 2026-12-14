import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AssignmentSubmissionsPage } from '../pages/assignments/AssignmentSubmissionsPage.jsx';

vi.mock('../api/grades.api.js', () => ({
  gradesApi: {
    listSubmissions: vi.fn().mockResolvedValue({
      assignment: {
        _id: 'a1',
        title: 'SRS Lab',
        maxMarks: 100,
        dueDate: '2026-12-20T10:00:00Z',
        rubric: [],
      },
      items: [
        {
          student: { _id: 's1', name: 'Alice', email: 'alice@uniportal.edu', rollNumber: 'CSE01' },
          status: 'submitted',
          submission: {
            _id: 'sub1',
            submittedAt: '2026-12-12T10:00:00Z',
            versions: [
              {
                versionNumber: 1,
                files: [{ originalName: 'alice.pdf', storageKey: 'a.pdf', mimeType: 'application/pdf' }],
              },
            ],
          },
          grade: null,
        },
      ],
      pagination: { page: 1, totalPages: 1, total: 1 },
    }),
  },
}));

describe('AssignmentSubmissionsPage', () => {
  it('renders submissions table and bulk actions', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/assignments/a1/submissions']}>
          <Routes>
            <Route path="/assignments/:assignmentId/submissions" element={<AssignmentSubmissionsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /bulk zip/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /publish all grades/i })).toBeInTheDocument();
  });
});
