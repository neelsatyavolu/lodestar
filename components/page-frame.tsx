import Link from "next/link";
import type { ReactNode } from "react";
import { Mark } from "./mark";

/** A page outside the app with one thing to do on it: a new password, letting an agent in. */
export function PageFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-4 py-12">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 self-start pl-1" aria-label="Lodestar home">
        <Mark />
        <span className="text-[19px] font-semibold tracking-[-0.03em]">Lodestar</span>
      </Link>
      <div className="rise rounded-2xl bg-card p-6 sm:p-8">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink">{title}</h1>
        {children}
      </div>
    </main>
  );
}
