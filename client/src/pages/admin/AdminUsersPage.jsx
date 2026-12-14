import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Trash2, Shield } from 'lucide-react';
import { authApi } from '../../api/auth.api.js';
import { getApiErrorMessage } from '../../api/client.js';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { formatDateTimeIST } from '../../utils/date.js';

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const usersQuery = useQuery({
    queryKey: ['admin-users', page, roleFilter, search],
    queryFn: () => authApi.listAdminUsers({ page, limit: 15, role: roleFilter, search }),
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => authApi.listAuditLogs({ page: 1, limit: 15 }),
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }) => authApi.updateUserRole(id, role),
    onSuccess: () => {
      toast.success('Role updated');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => authApi.deleteUser(id),
    onSuccess: () => {
      toast.success('User deactivated');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (usersQuery.isLoading) return <PageSkeleton />;

  const users = usersQuery.data?.items || [];
  const pagination = usersQuery.data?.pagination || { page: 1, totalPages: 1 };
  const logs = auditQuery.data?.items || [];

  return (
    <div className="space-y-8">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
          Administration
        </p>
        <h1 className="text-3xl font-bold flex items-center gap-2 mt-0.5">
          <Shield className="h-6 w-6 text-brand-600 dark:text-brand-400" aria-hidden="true" />
          <span>User &amp; Role Administration</span>
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Assign roles, deactivate users, and review audit logs.
        </p>
      </div>

      <div className="rounded-xl bg-surface border border-hairline p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email, or roll number..."
            className="flex-1 rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            aria-label="Search users"
          />
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-hairline bg-canvas/50 px-3 py-2 text-sm"
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline font-mono text-xs uppercase text-ink-muted">
              <tr>
                <th className="py-3 px-2">Name</th>
                <th className="py-3 px-2">Email</th>
                <th className="py-3 px-2">Roll / Dept</th>
                <th className="py-3 px-2">Role</th>
                <th className="py-3 px-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-2 font-medium">{u.name}</td>
                  <td className="py-3 px-2 text-ink-muted">{u.email}</td>
                  <td className="py-3 px-2 font-mono text-xs text-ink-muted">
                    {u.rollNumber || u.department || '—'}
                  </td>
                  <td className="py-3 px-2">
                    <select
                      aria-label={`Role for ${u.name}`}
                      value={u.role}
                      onChange={(e) => roleMutation.mutate({ id: u.id, role: e.target.value })}
                      className="rounded border border-hairline bg-canvas/50 px-2 py-1 text-xs capitalize"
                    >
                      <option value="student">student</option>
                      <option value="teacher">teacher</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(u.id)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      aria-label={`Deactivate ${u.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between pt-2 text-xs text-ink-muted">
          <span className="font-mono">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded border border-hairline disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded border border-hairline disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-surface border border-hairline p-5">
        <h2 className="text-lg font-semibold mb-3">Recent Audit Trail</h2>
        <div className="space-y-2 text-sm">
          {logs.map((log) => (
            <div
              key={log._id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-hairline last:border-0"
            >
              <div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted mr-2">
                  {log.action}
                </span>
                <span className="text-ink-muted">
                  by {log.actor?.name || 'System'} ({log.entityType})
                </span>
              </div>
              <span className="text-xs font-mono text-ink-muted">
                {formatDateTimeIST(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
