import type { ReactNode } from "react";

/** The opening of an empty page: what it does in two short lines, beside the bearing line (`art`). */
export function Hero({ title, second, children, actions, art }: { title: string; second: string; children: ReactNode; actions?: ReactNode; art: ReactNode }) {
  return (
    <div data-hero className="mb-7 grid items-center gap-x-16 sm:mb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
      <div>
        <h1 className="font-display text-[clamp(34px,5.4vw,60px)] text-ink">
          {title}
          <br />
          {second}
        </h1>
        <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-body [text-wrap:pretty] sm:mt-5 sm:text-[17px]">{children}</p>
        {actions && <div className="mt-7 flex flex-wrap gap-2">{actions}</div>}
      </div>
      {/* On a phone the line only shows where there is no form waiting below it. */}
      <div className={actions ? "max-lg:mx-auto max-lg:mt-14 max-lg:max-w-sm" : "max-lg:hidden"}>{art}</div>
    </div>
  );
}
