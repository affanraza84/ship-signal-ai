import {
  Activity,
  GitBranch,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { NavSection } from '../lib/types';

export interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'command-center', label: 'Command Center', icon: Activity },
  { id: 'release-intelligence', label: 'Release Intelligence', icon: Layers },
  { id: 'risk-intelligence', label: 'Risk Intelligence', icon: ShieldAlert },
  { id: 'ai-copilot', label: 'AI Copilot', icon: Sparkles },
  { id: 'dependency-explorer', label: 'Dependency Explorer', icon: GitBranch },
  { id: 'action-center', label: 'Action Center', icon: Wrench },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  forgeConnected: boolean;
  actionCount: number;
}

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  forgeConnected,
  actionCount,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-navy-900 border-r border-navy-800">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-navy-800 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-signal-blue/35 bg-signal-blue/15 text-signal-blue">
            <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">ShipSignal AI</p>
            <p className="font-mono text-[10px] text-slate-400">Release Intelligence</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-4">
        <p className="px-2.5 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-slate-500">
          Workspace
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const showCount = item.id === 'action-center' && actionCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'border border-signal-blue/30 bg-signal-blue/12 text-white'
                  : 'border border-transparent text-slate-400 hover:bg-navy-850 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-signal-blue' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {showCount && (
                <span className="tabular-nums rounded-full bg-navy-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {actionCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer status */}
      <div className="border-t border-navy-800 p-4">
        <div className="rounded-lg border border-navy-800 bg-navy-950/70 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${forgeConnected ? 'bg-signal-teal' : 'bg-signal-amber'}`}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-slate-200">
              {forgeConnected ? 'Forge Bridge Live' : 'Bridge Offline'}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-500">
            Releases: <span className="text-signal-teal">Live Jira</span> · Other views:{' '}
            <span className="text-signal-amber">Preview</span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[82vw]">{navContent}</div>
        </div>
      )}
    </>
  );
}
