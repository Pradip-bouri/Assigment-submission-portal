import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserCircle,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { NotificationBell } from './NotificationBell.jsx';

export function AppShell() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['student', 'teacher', 'admin'] },
    { to: '/courses', label: 'Courses', icon: BookOpen, roles: ['student', 'teacher', 'admin'] },
    { to: '/admin/users', label: 'User & Audit Admin', icon: ShieldCheck, roles: ['admin'] },
    { to: '/profile', label: 'Profile', icon: UserCircle, roles: ['student', 'teacher', 'admin'] },
  ].filter((item) => item.roles.includes(user?.role));

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out');
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-surface border-r border-hairline transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-hairline">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <span className="font-display font-bold text-lg leading-none block text-ink">
                UniPortal
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Dept. of CSE
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-md text-ink-muted hover:bg-muted"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 border-l-2 border-brand-600 dark:bg-brand-800/35 dark:text-brand-200 dark:border-brand-400'
                      : 'text-ink-muted hover:bg-muted hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="absolute bottom-0 inset-x-0 p-4 border-t border-hairline bg-surface">
          <div className="mb-3 px-2">
            <p className="text-sm font-semibold truncate">{user?.name}</p>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {user?.role}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface/90 backdrop-blur-sm border-b border-hairline px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-ink-muted hover:bg-muted"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden lg:flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-muted">
            <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />
            <span>Academic Term • Fall 2026</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-ink-muted hover:bg-muted hover:text-ink"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            <NotificationBell />

            <Link
              to="/profile"
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-muted text-sm font-medium hover:ring-1 hover:ring-brand-500/40 transition-all"
            >
              <span className="h-6 w-6 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs font-bold">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
              <span className="hidden sm:inline max-w-[120px] truncate">{user?.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
