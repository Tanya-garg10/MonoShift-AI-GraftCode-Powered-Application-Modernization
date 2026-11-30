import { useCallback, useState } from 'react';
import { apiRequest } from './client/api.ts';
import { WorkspaceLayout } from './client/components/WorkspaceLayout.tsx';
import { AdvisorPage } from './client/pages/AdvisorPage.tsx';
import { AnalyzerPage } from './client/pages/AnalyzerPage.tsx';
import { AuthPage } from './client/pages/AuthPage.tsx';
import { DashboardPage } from './client/pages/DashboardPage.tsx';
import { GraftCodeCenterPage } from './client/pages/GraftCodeCenterPage.tsx';
import { LandingPage } from './client/pages/LandingPage.tsx';
import { ModuleWorkspacePage } from './client/pages/ModuleWorkspacePage.tsx';
import { PlaygroundPage } from './client/pages/PlaygroundPage.tsx';
import { ReportPage } from './client/pages/ReportPage.tsx';
import { VisualizerPage } from './client/pages/VisualizerPage.tsx';
import type { AuthUser, GraftConfigSnapshot, WorkspaceView } from './client/types.ts';

export default function App() {
  const [surface, setSurface] = useState<'landing' | 'auth' | 'workspace'>('landing');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>('dashboard');
  const [gatewayReady, setGatewayReady] = useState(false);

  const refreshGatewayStatus = useCallback(async (authToken: string) => {
    try {
      const status = await apiRequest<GraftConfigSnapshot>('/api/graft/status', {
        token: authToken,
      });
      setGatewayReady(status.readyForRemoteExecution);
    } catch {
      // ignore
    }
  }, []);

  const handleAuthSuccess = (newToken: string, authUser: AuthUser) => {
    setToken(newToken);
    setUser(authUser);
    setSurface('workspace');
    setActiveView('dashboard');
    void refreshGatewayStatus(newToken);
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST', token });
      } catch {
        // ignore
      }
    }
    setToken(null);
    setUser(null);
    setSurface('landing');
  };

  if (surface === 'landing') {
    return (
      <LandingPage
        onLaunchWorkspace={() => {
          if (token && user) {
            setSurface('workspace');
          } else {
            setSurface('auth');
          }
        }}
      />
    );
  }

  if (surface === 'auth' || !token || !user) {
    return (
      <AuthPage
        onSuccess={handleAuthSuccess}
        onBackToLanding={() => setSurface('landing')}
      />
    );
  }

  const renderWorkspaceView = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardPage token={token} onNavigate={setActiveView} />;
      case 'analyzer':
        return (
          <AnalyzerPage
            token={token}
            onNavigate={setActiveView}
            onConfigChanged={() => void refreshGatewayStatus(token)}
          />
        );
      case 'module:BillingModule':
        return (
          <ModuleWorkspacePage
            token={token}
            moduleName="BillingModule"
            onConfigChanged={() => void refreshGatewayStatus(token)}
          />
        );
      case 'module:InventoryModule':
        return (
          <ModuleWorkspacePage
            token={token}
            moduleName="InventoryModule"
            onConfigChanged={() => void refreshGatewayStatus(token)}
          />
        );
      case 'module:NotificationModule':
        return (
          <ModuleWorkspacePage
            token={token}
            moduleName="NotificationModule"
            onConfigChanged={() => void refreshGatewayStatus(token)}
          />
        );
      case 'graftcode':
        return (
          <GraftCodeCenterPage
            token={token}
            onConfigChanged={() => void refreshGatewayStatus(token)}
          />
        );
      case 'visualizer':
        return <VisualizerPage token={token} />;
      case 'playground':
        return <PlaygroundPage token={token} />;
      case 'advisor':
        return <AdvisorPage token={token} />;
      case 'report':
        return <ReportPage token={token} />;
    }
  };

  return (
    <WorkspaceLayout
      user={user}
      activeView={activeView}
      gatewayReady={gatewayReady}
      onSelectView={setActiveView}
      onLogout={() => void handleLogout()}
    >
      {renderWorkspaceView()}
    </WorkspaceLayout>
  );
}
