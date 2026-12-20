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
    <div className="flex h-full flex-col border-r border-ds-border bg-ds-surface">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between border-b border-ds-border px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-ds-brand-bold text-ds-text-inverse">
            <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-ds-text">
              ShipSignal AI
            </p>
            <p className="truncate text-[11px] text-ds-text-subtlest">
              Release Intelligence
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          title="Close navigation menu"
          className="rounded-md p-1 text-ds-text-subtle transition-colors hover:bg-ds-neutral hover:text-ds-text lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 space-y-0.5 px-2.5 py-3">
        <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ds-text-subtlest">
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
              className={`relative flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-ds-selected text-ds-text-selected'
                  : 'text-ds-text-subtle hover:bg-ds-neutral hover:text-ds-text'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r bg-ds-brand-bold"
                />
              )}
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {showCount && (
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    isActive
                      ? 'bg-ds-brand-bold text-ds-text-inverse'
                      : 'bg-ds-neutral text-ds-text-subtle'
                  }`}
                >
                  {actionCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer status */}
      <div className="border-t border-ds-border p-3">
        <div className="rounded-md border border-ds-border bg-ds-surface-sunken px-3 py-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                forgeConnected ? 'bg-ds-success-bold' : 'bg-ds-warning-bold'
              }`}
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-ds-text">
              {forgeConnected ? 'Forge Bridge Live' : 'Bridge Offline'}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-ds-text-subtlest">
            Data mode: <span className="font-medium text-ds-success-text">Live Jira Cloud</span>
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 lg:block">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-60 max-w-[82vw] shadow-ds-overlay">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
