import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Bot,
  Building2,
  Compass,
  FolderKanban,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plug,
  Search,
  Settings,
  Sun,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useThemeLang } from '../contexts/ThemeLangContext';

interface AdminLayoutProps {
  unreadNotifications?: number;
  pendingInquiries?: number;
  demoMode?: boolean;
  onToggleDemoMode?: () => void;
}

export function AdminLayout({
  unreadNotifications = 0,
  pendingInquiries = 0,
  demoMode = false,
  onToggleDemoMode,
}: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, lang, setLang, t } = useThemeLang();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navGroups = [
    {
      label: t('Pilotage', 'Overview'),
      items: [
        { to: '/dashboard', label: t('Tableau de bord', 'Dashboard'), icon: LayoutDashboard },
        { to: '/analytics', label: t('Analytics', 'Analytics'), icon: BarChart3 },
        { to: '/notifications', label: t('Notifications', 'Notifications'), icon: Bell, count: unreadNotifications },
      ],
    },
    {
      label: t('Prospection Outbound', 'Outbound Hunting'),
      items: [
        { to: '/hunter', label: t('Hunter Engine', 'Hunter Engine'), icon: Search },
        { to: '/hunter/results', label: t('Résultats & Intent', 'Results & Intent'), icon: Compass },
        { to: '/hunter/history', label: t('Historique recherches', 'Search History'), icon: FolderKanban },
        { to: '/campaigns', label: t('Campagnes', 'Campaigns'), icon: Target },
      ],
    },
    {
      label: t('CRM & Acquisition', 'CRM & Acquisition'),
      items: [
        { to: '/leads', label: t('Prospects', 'Leads'), icon: Users },
        { to: '/crm', label: t('Vue CRM', 'CRM Table'), icon: Users },
        { to: '/kanban', label: t('Pipeline Kanban', 'Kanban Board'), icon: FolderKanban },
        { to: '/companies', label: t('Entreprises', 'Companies'), icon: Building2 },
        { to: '/inquiries', label: t('Demandes entrantes', 'Inquiries'), icon: Inbox, count: pendingInquiries },
      ],
    },
    {
      label: t('IA & Communication', 'AI & Messaging'),
      items: [
        { to: '/assistant', label: t('Assistant Commercial', 'Sales Assistant'), icon: Bot },
        { to: '/messages', label: t('WhatsApp & E-mails', 'WhatsApp & Email'), icon: MessageSquare },
      ],
    },
    {
      label: t('Système', 'System'),
      items: [
        { to: '/integrations', label: t('Connecteurs API', 'Integrations'), icon: Plug },
        { to: '/settings', label: t('Paramètres', 'Settings'), icon: Settings },
      ],
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F4F5F7] text-[#101114] dark:bg-[#101114] dark:text-[#F5F5F5]">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#191B20] border-r border-[#E2E4E9] dark:border-[#30323A] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E4E9] dark:border-[#30323A] shrink-0">
          <Link to="/dashboard" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-7 h-7 rounded bg-[#D92332] text-white font-display font-bold text-xs flex items-center justify-center">
              3A
            </span>
            <span className="font-display font-bold text-sm tracking-tight">3ADev Hunter</span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-[#9297A1] hover:text-white"
            aria-label="Fermer le menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-[#6B7280] dark:text-[#9297A1]">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/hunter'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-[#D92332] text-white'
                            : 'text-[#4B5563] dark:text-[#9297A1] hover:bg-[#F3F4F6] dark:hover:bg-[#202228] hover:text-[#101114] dark:hover:text-[#F5F5F5]'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && item.count > 0 && (
                        <span className="font-mono tabular-nums text-[11px] opacity-90">{item.count}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E2E4E9] dark:border-[#30323A] space-y-2">
          <Link
            to="/public"
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#4B5563] dark:text-[#9297A1] hover:text-[#D92332] transition-colors rounded-md"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t('Voir le site public Inbound', 'View Public Inbound Site')}</span>
          </Link>
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[#F9FAFB] dark:bg-[#202228] border border-[#E2E4E9] dark:border-[#30323A]">
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">{user?.displayName || 'Administrateur'}</div>
              <div className="text-[11px] text-[#6B7280] dark:text-[#9297A1] truncate">{user?.email}</div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 text-[#9297A1] hover:text-[#D92332] transition-colors"
              title={t('Se déconnecter', 'Sign out')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 lg:px-8 bg-white dark:bg-[#191B20] border-b border-[#E2E4E9] dark:border-[#30323A] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md border border-[#E2E4E9] dark:border-[#30323A]"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#6B7280] dark:text-[#9297A1] truncate">
              3ADev Innovation <span aria-hidden="true">/</span>{' '}
              <span className="text-[#101114] dark:text-[#F5F5F5] font-medium">
                {location.pathname.replace('/', '') || 'dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleDemoMode && (
              <button
                onClick={onToggleDemoMode}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  demoMode
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-400'
                    : 'border-[#E2E4E9] dark:border-[#30323A] text-[#6B7280] dark:text-[#9297A1] hover:text-[#F5F5F5]'
                }`}
              >
                {demoMode ? 'Environnement DEMO actif' : 'Données réelles'}
              </button>
            )}
            <button
              onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
              className="px-2.5 py-1.5 text-xs font-mono border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-[#6B7280] dark:text-[#9297A1] hover:text-[#101114] dark:hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0"
            >
              {lang.toUpperCase()}
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-[#6B7280] dark:text-[#9297A1] hover:text-[#101114] dark:hover:text-[#F5F5F5] transition-colors shrink-0"
              aria-label="Changer le thème"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/hunter"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t('Nouvelle recherche', 'New Hunt')}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
