import {
  Activity,
  Bell,
  Boxes,
  Cpu,
  FileBarChart2,
  GitBranch,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Play,
  Receipt,
  Sparkles,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AuthUser, WorkspaceView } from '../types.ts';

interface WorkspaceLayoutProps {
  user: AuthUser;
  activeView: WorkspaceView;
  gatewayReady: boolean;
  onSelectView: (view: WorkspaceView) => void;
  onLogout: () => void;
  children: ReactNode;
}

interface NavItem {
  id: WorkspaceView;
  label: string;
  section: 'Architecture' | 'CoreBiz Modules' | 'Execution & Insights';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Overview', section: 'Architecture', icon: LayoutDashboard },
  { id: 'analyzer', label: 'Monolith Analyzer', section: 'Architecture', icon: GitBranch },
  { id: 'visualizer', label: 'Architecture Visualizer', section: 'Architecture', icon: Network },
  { id: 'graftcode', label: 'GraftCode Center', section: 'Architecture', icon: Layers },
  { id: 'module:BillingModule', label: 'Billing Module', section: 'CoreBiz Modules', icon: Receipt },
  { id: 'module:InventoryModule', label: 'Inventory Module', section: 'CoreBiz Modules', icon: Boxes },
  { id: 'module:NotificationModule', label: 'Notifications Module', section: 'CoreBiz Modules', icon: Bell },
  { id: 'playground', label: 'Execution Playground', section: 'Execution & Insights', icon: Play },
  { id: 'advisor', label: 'AI Architecture Advisor', section: 'Execution & Insights', icon: Sparkles },
  { id: 'report', label: 'Modernization Report', section: 'Execution & Insights', icon: FileBarChart2 },
];

const VIEW_TITLES: Record<WorkspaceView, string> = {
  dashboard: 'Workspace Overview',
  analyzer: 'CoreBiz Monolith Analyzer',
  visualizer: 'Architecture Visualizer',
  graftcode: 'GraftCode Integration Center',
  'module:BillingModule': 'BillingModule Workspace',
  'module:InventoryModule': 'InventoryModule Workspace',
  'module:NotificationModule': 'NotificationModule Workspace',
  playground: 'Execution Playground',
  advisor: 'AI Architecture Advisor',
  report: 'Modernization Report',
};

export function WorkspaceLayout({
  user,
  activeView,
  gatewayReady,
  onSelectView,
  onLogout,
  children,
}: WorkspaceLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sections: Array<'Architecture' | 'CoreBiz Modules' | 'Execution & Insights'> = [
    'Architecture',
    'CoreBiz Modules',
    'Execution & Insights',
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/90 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-5 border-b border-slate-100">
          <button
            type="button"
            onClick={() => onSelectView('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-md"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 text-white">
              <Cpu className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              MonoShift AI
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-5 space-y-6" aria-label="Workspace navigation">
          {sections.map((section) => (
            <div key={section}>
              <p className="px-2.5 text-[11px] font-semibold tracking-wide text-slate-400">
                {section}
              </p>
              <div className="mt-1.5 space-y-0.5">
                {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectView(item.id);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-700' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-100 space-y-3">
        <div className="px-2.5 py-2 rounded-lg bg-[#FAF9F7] border border-slate-200/80">
          <p className="text-xs font-medium text-slate-900 truncate">{user.name}</p>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <LogOut className="h-4 w-4 text-slate-400" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FAF9F7]/95 backdrop-blur-sm border-b border-slate-200/80 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">CoreBiz</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-600 whitespace-nowrap">
              <Activity className="h-3.5 w-3.5 text-indigo-600" />
              <span>
                Gateway: {gatewayReady ? 'Configured' : 'Local Mode (Remote Pending)'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onSelectView('playground')}
              className="px-3.5 py-2 rounded-lg bg-indigo-700 text-white text-xs font-medium hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
            >
              Run Method
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
