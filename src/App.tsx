import React from 'react';
import { AuthGate } from '@/components/AuthGate';
import { useAppStore } from '@/store/useAppStore';

export const App: React.FC = () => {
  const setAuthSession = useAppStore((s) => s.setAuthSession);

  const handleLaunchDemoSandbox = () => {
    setAuthSession({
      authMode: 'demo',
      uid: 'demo-obsidian-user',
      email: 'demo@obsidian-os.local',
      displayName: 'Demo Athlete',
      syncStatus: 'demo_local',
    });
  };

  return (
    <AuthGate
      onLaunchDemoSandbox={handleLaunchDemoSandbox}
      renderOnboarding={() => (
        <div className="min-h-dvh bg-[#050507] text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="obsidian-card p-6 max-w-md text-center">
            <div className="type-micro-label mb-2">OBSIDIAN OS</div>
            <h1 className="type-card-title">Dynamic Onboarding Wizard Initializing</h1>
          </div>
        </div>
      )}
      renderApp={() => (
        <div className="min-h-dvh bg-[#050507] text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="obsidian-card p-6 max-w-md text-center">
            <div className="type-micro-label mb-2">OBSIDIAN OS</div>
            <h1 className="type-card-title">Central Command Hub Ready</h1>
          </div>
        </div>
      )}
    />
  );
};

export default App;
