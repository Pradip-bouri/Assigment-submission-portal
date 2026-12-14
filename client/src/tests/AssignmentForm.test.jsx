import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AssignmentFormPage } from '../pages/assignments/AssignmentFormPage.jsx';

vi.mock('../api/assignments.api.js', () => ({
  assignmentsApi: {
    create: vi.fn().mockResolvedValue({ assignment: { _id: 'a1' } }),
    getDetail: vi.fn(),
  },
}));

describe('AssignmentFormPage', () => {
  it('renders assignment creation fields and validates missing title', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/courses/c1/assignments/new']}>
          <Routes>
            <Route path="/courses/:courseId/assignments/new" element={<AssignmentFormPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('heading', { name: /create assignment/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /save assignment/i }));
    expect(await screen.findByText(/title is required/i)).toBeInTheDocument();
  });
});
