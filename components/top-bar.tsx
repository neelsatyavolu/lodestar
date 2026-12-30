import { BedDouble, Bot, LogOut, Luggage, MoreHorizontal, Plane, SlidersHorizontal, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Floating } from "./floating";
import { GitHubMark, REPO_URL } from "./github-link";
import { Mark } from "./mark";
import { useGlide } from "./motion";
import { ThemePicker } from "./theme-toggle";
import { Button, IconButton, useDismiss } from "./ui";

export type Mode = "search" | "stays" | "ai" | "trips";
export const MODES: Mode[] = ["search", "stays", "ai", "trips"];
const NAV: Record<Mode, { label: string; icon: typeof Plane }> = {
  search: { label: "Flights", icon: Plane },
  stays: { label: "Stays", icon: BedDouble },
  ai: { label: "Plan", icon: Sparkles },
  trips: { label: "Trips", icon: Luggage },
};

/** The four places in the app. Across the top on a computer, along the bottom edge on a phone. */
function Nav({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  const ref = useGlide<HTMLElement>();
  return (
    <nav
      ref={ref}
      aria-label="Main"
      style={{ "--glide": "var(--elev)" } as React.CSSProperties}
      className="glide flex gap-0.5 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-40 max-sm:border-t max-sm:border-hairline max-sm:bg-canvas max-sm:px-3 max-sm:pb-[max(env(safe-area-inset-bottom),6px)] max-sm:pt-1.5 sm:absolute sm:left-1/2 sm:-translate-x-1/2"
    >
      {MODES.map((m) => {
        const { label, icon: Icon } = NAV[m];
        const on = mode === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onMode(m)}
            aria-current={on ? "page" : undefined}
            data-on={on ? "" : undefined}
            data-tour={m}
            className={`press inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-medium max-sm:h-12 max-sm:flex-1 max-sm:flex-col max-sm:gap-0.5 max-sm:rounded-lg max-sm:text-[12px] sm:h-9 sm:rounded-full sm:px-3.5 sm:text-[14px] sm:pointer-coarse:h-11 ${on ? "text-ink" : "text-mute hover:text-ink"}`}
          >
            <Icon className="size-[18px] sm:max-md:hidden sm:size-4" strokeWidth={on ? 2.1 : 1.8} aria-hidden />
            {label}
          </button>
        );
      })}
    </nav>
  );
}

const rowClass = "flex h-9 w-full cursor-pointer items-center gap-3 rounded-sm px-2.5 text-left text-[14px] text-body hover:bg-elevated hover:text-ink pointer-coarse:h-11";

function MenuRow({ icon, children, onClick }: { icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={rowClass}>
      <span className="text-mute">{icon}</span>
      {children}
    </button>
  );
}

type Props = {
  mode: Mode;
  onMode: (m: Mode) => void;
  /** Null while signed out. */
  user: { name: string; email: string } | null;
  /** Offers to connect ChatGPT or Grok; left out once one is. */
  onConnectAi: (() => void) | null;
  onPreferences: () => void;
  onAgents: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
};

function AccountMenu({ user, onPreferences, onAgents, onSignOut }: Pick<Props, "user" | "onPreferences" | "onAgents" | "onSignOut">) {
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  const then = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div ref={root} className="relative">
      {user ? (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`Account: ${user.name}`}
          title={user.name}
          data-tour="account"
          className="press relative flex size-9 cursor-pointer items-center justify-center rounded-full bg-primary text-[14px] font-semibold text-primary-on after:absolute after:-inset-1 hover:bg-primary-hover"
        >
          {user.name.slice(0, 1).toUpperCase()}
        </button>
      ) : (
        <IconButton label="More" aria-expanded={open} onClick={() => setOpen(!open)}>
          <MoreHorizontal size={18} />
        </IconButton>
      )}
      <Floating open={open} anchor={root} align="end" fit="own" className="w-72 !rounded-xl">
        <div className="p-1.5">
          {user && (
            <div className="px-2.5 pb-3 pt-2">
              <p className="truncate text-[15px] font-semibold text-ink">{user.name}</p>
              <p className="truncate text-[13px] text-mute">{user.email}</p>
            </div>
          )}
          <MenuRow icon={<SlidersHorizontal size={16} />} onClick={then(onPreferences)}>
            Travel preferences
          </MenuRow>
          {user && (
            <MenuRow icon={<Bot size={16} />} onClick={then(onAgents)}>
              Agents
            </MenuRow>
          )}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={rowClass} onClick={() => setOpen(false)}>
            <span className="text-mute">
              <GitHubMark size={16} />
            </span>
            Source on GitHub
          </a>
          {user && (
            <MenuRow icon={<LogOut size={16} />} onClick={then(onSignOut)}>
              Sign out
            </MenuRow>
          )}
          <div className="px-1 pb-1 pt-3">
            <ThemePicker />
          </div>
        </div>
      </Floating>
    </div>
  );
}

export function TopBar({ mode, onMode, user, onConnectAi, onPreferences, onAgents, onSignIn, onSignOut }: Props) {
  return (
    <header className="sticky top-0 z-40 bg-canvas">
      <div className="relative mx-auto flex h-(--bar) max-w-[1160px] items-center gap-2 px-4 transition-[max-width] duration-(--spring-ms) ease-spring sm:px-6 lg:[body:has([data-wide])_&]:max-w-full lg:[body:has([data-wide])_&]:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-md pointer-coarse:min-h-11" aria-label="Lodestar home">
          <Mark />
          <span className="text-[19px] font-semibold tracking-[-0.03em] sm:max-lg:sr-only">Lodestar</span>
        </Link>
        <Nav mode={mode} onMode={onMode} />
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {onConnectAi && (
            <Button size="sm" variant="quiet" onClick={onConnectAi} data-tour="connect" className="max-md:hidden">
              Connect AI
            </Button>
          )}
          <IconButton label="Travel preferences" onClick={onPreferences} data-tour="prefs">
            <SlidersHorizontal size={17} />
          </IconButton>
          {!user && (
            <Button variant="primary" onClick={onSignIn}>
              Sign in
            </Button>
          )}
          <AccountMenu user={user} onPreferences={onPreferences} onAgents={onAgents} onSignOut={onSignOut} />
        </div>
      </div>
    </header>
  );
}
