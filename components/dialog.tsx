import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { usePresence } from "./motion";
import { IconButton } from "./ui";

/**
 * A native modal dialog: rises into place, and on a phone is a sheet from the
 * bottom edge. The header and the optional footer stay put; only the body
 * scrolls, so actions are always on screen however tall the content or short
 * the window. Escape and the close button call onClose. `bare` leaves out the
 * header, for content that brings its own.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  width = 520,
  bare = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  bare?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Kept while the dialog sinks away, so it doesn't empty itself on the way out.
  const shown = usePresence(open, 240);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The browser focuses the first control, which is Close. With no field asking for focus, the dialog itself takes it.
      if (document.activeElement === d.querySelector("[data-close]")) d.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={() => open && onClose()}
      aria-label={title}
      tabIndex={-1}
      style={{ "--width": `${width}px` } as React.CSSProperties}
      className="sheet m-auto w-[min(var(--width),calc(100vw-32px))] overflow-hidden rounded-2xl bg-card p-0 text-ink focus-visible:outline-none! max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      <div className="flex max-h-[calc(100dvh-32px)] flex-col max-sm:pb-[env(safe-area-inset-bottom)]">
        {!bare && (
          <div className="flex shrink-0 items-center justify-between gap-4 pb-2 pl-6 pr-4 pt-5">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em]">{title}</h2>
            <IconButton label="Close" data-close onClick={onClose}>
              <X size={17} />
            </IconButton>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{shown && children}</div>
        {shown && footer && <div className="shrink-0 px-6 pb-5 pt-3">{footer}</div>}
      </div>
    </dialog>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-charcoal">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] text-mute">{hint}</span>}
    </label>
  );
}

/** A label over something that isn't one input (a picker, a set of chips). */
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1.5 block text-[13px] font-medium text-charcoal">{label}</span>
      {children}
    </div>
  );
}

export const inputClass =
  "h-10 w-full rounded-md border border-hairline-strong bg-deep px-3 text-[14px] text-ink outline-none placeholder:text-mute hover:border-hairline-hover focus:border-accent focus:bg-card max-sm:h-12 max-sm:text-[16px]";
