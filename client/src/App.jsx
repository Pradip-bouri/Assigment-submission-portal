import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.jsx';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage.jsx';
import { DashboardPage } from './pages/dashboard/DashboardPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { AdminUsersPage } from './pages/admin/AdminUsersPage.jsx';
import { CoursesPage } from './pages/courses/CoursesPage.jsx';
import { CourseDetailPage } from './pages/courses/CourseDetailPage.jsx';
import { AssignmentFormPage } from './pages/assignments/AssignmentFormPage.jsx';
import { AssignmentDetailPage } from './pages/assignments/AssignmentDetailPage.jsx';
import { AssignmentSubmissionsPage } from './pages/assignments/AssignmentSubmissionsPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/courses" element={<CoursesPage />} />
                  <Route path="/courses/:courseId" element={<CourseDetailPage />} />
                  <Route element={<ProtectedRoute allowedRoles={['teacher', 'admin']} />}>
                    <Route path="/courses/:courseId/assignments/new" element={<AssignmentFormPage />} />
                    <Route path="/assignments/:assignmentId/edit" element={<AssignmentFormPage />} />
                    <Route path="/assignments/:assignmentId/submissions" element={<AssignmentSubmissionsPage />} />
                  </Route>
                  <Route path="/assignments/:assignmentId" element={<AssignmentDetailPage />} />
                  <Route path="/profile" element={<ProfilePage />} />

                  <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                    <Route path="/admin/users" element={<AdminUsersPage />} />
                  </Route>
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
