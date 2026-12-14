import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CoursesPage } from '../pages/courses/CoursesPage.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 't1', name: 'Prof. Rao', role: 'teacher' },
    loading: false,
  }),
}));

vi.mock('../api/courses.api.js', () => ({
  coursesApi: {
    list: vi.fn().mockResolvedValue({
      courses: [
        {
          _id: 'c1',
          name: 'Software Engineering',
          code: 'CS301',
          semester: 'Fall 2026',
          description: 'Core SE course',
          teacher: { name: 'Prof. Rao' },
          enrolledCount: 10,
          assignmentCount: 2,
        },
      ],
    }),
  },
}));

describe('CoursesPage', () => {
  it('renders teacher courses and Create Course button', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CoursesPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Software Engineering')).toBeInTheDocument();
    expect(screen.getByText('CS301')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create course/i })).toBeInTheDocument();
  });
});
