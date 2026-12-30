import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame } from "@/components/page-frame";
import { ResetForm } from "@/components/reset-form";

export const metadata: Metadata = { title: "Reset password — Lodestar", robots: { index: false } };

export default function ResetPage() {
  return (
    <PageFrame title="Choose a new password">
      <Suspense fallback={null}>
        <ResetForm />
      </Suspense>
    </PageFrame>
  );
}
