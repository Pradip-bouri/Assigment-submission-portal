import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../pages/dashboard/DashboardPage.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 's1', name: 'Student 01', role: 'student' },
    loading: false,
  }),
}));

vi.mock('../api/dashboards.api.js', () => ({
  dashboardsApi: {
    getStudent: vi.fn().mockResolvedValue({
      stats: {
        enrolledCoursesCount: 2,
        pendingCount: 1,
        submittedCount: 3,
        gradedCount: 2,
        averageScorePct: 87.5,
      },
      upcomingDeadlines: [
        {
          _id: 'a1',
          title: 'Architecture Spec',
          courseCode: 'CS301',
          dueDate: '2026-12-20T12:00:00Z',
          submissionStatus: 'not_submitted',
        },
      ],
      recentGrades: [],
    }),
  },
}));

describe('DashboardPage', () => {
  it('renders student dashboard metrics and upcoming deadlines', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('87.5%')).toBeInTheDocument();
    expect(screen.getByText('Architecture Spec')).toBeInTheDocument();
  });
});
