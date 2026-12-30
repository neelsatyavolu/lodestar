import { ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { post } from "@/lib/client";
import { Dialog, inputClass } from "./dialog";
import { Button, Segmented } from "./ui";

export type Provider = "codex" | "grok";
export const PROVIDER_NAME: Record<Provider, string> = { codex: "ChatGPT", grok: "Grok" };

const HOW: Record<Provider, string> = {
  codex: "Sign in with your ChatGPT account. You'll land on a page that doesn't load (a localhost address). That's expected: copy the full address from the address bar and paste it below.",
  grok: "Sign in with your X / Grok account. Grok then shows a code. Copy it and paste it below.",
};

export function ConnectAI({ open, onClose, onConnected, signedIn, initial = "codex" }: { open: boolean; onClose: () => void; onConnected: (p: Provider) => void; signedIn: boolean; initial?: Provider }) {
  const [provider, setProvider] = useState<Provider>(initial);
  const [started, setStarted] = useState(false);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = (p: Provider) => {
    setProvider(p);
    setStarted(false);
    setPasted("");
    setError(null);
  };

  const start = async () => {
    setError(null);
    // Open the tab synchronously so popup blockers allow it, then point it at the sign-in URL.
    const tab = window.open("about:blank", "_blank");
    try {
      const { authorizeUrl } = await post<{ authorizeUrl: string }>(`/api/ai/${provider}/start`, {});
      if (tab) tab.location.href = authorizeUrl;
      else window.open(authorizeUrl, "_blank", "noopener");
      setStarted(true);
    } catch (err) {
      tab?.close();
      setError(err instanceof Error ? err.message : "Could not start sign-in.");
    }
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await post(`/api/ai/${provider}/complete`, { callback: pasted });
      onConnected(provider);
      reset(provider);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Connect an AI account"
      footer={
        <div className="flex items-center justify-end gap-2">
          {error && <p className="mr-auto text-[13px] text-danger">{error}</p>}
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!started || !pasted.trim() || busy} onClick={finish}>
            {busy ? "Connecting…" : "Connect"}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 px-6 pb-2 pt-2">
        <p className="text-[14px] leading-relaxed text-body">
          Lodestar&apos;s AI runs on your own ChatGPT or Grok subscription.{" "}
          {signedIn
            ? "The sign-in token is encrypted and saved to your Lodestar account, so it works wherever you sign in. Disconnect to remove it."
            : "The sign-in token is encrypted and kept only in this browser’s cookies. Sign in to Lodestar first to save it to your account."}
        </p>
        <Segmented label="AI account" className="w-full" value={provider} onChange={reset} options={(["codex", "grok"] as Provider[]).map((p) => [p, PROVIDER_NAME[p]])} />
        <ol className="space-y-6 text-[14px]">
          <Step n={1}>
            <p className="leading-relaxed text-body">{HOW[provider]}</p>
            <Button onClick={start}>
              Open {PROVIDER_NAME[provider]} sign-in <ExternalLink size={14} />
            </Button>
          </Step>
          <Step n={2} dim={!started}>
            <label htmlFor="ai-callback" className="block text-body">
              Paste the {provider === "codex" ? "address" : "code"} here
            </label>
            <input
              id="ai-callback"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              disabled={!started}
              placeholder={provider === "codex" ? "http://localhost:1455/auth/callback?code=…" : "Code from Grok"}
              className={`${inputClass} font-mono !text-[13px]`}
              autoComplete="off"
              spellCheck={false}
            />
          </Step>
        </ol>
      </div>
    </Dialog>
  );
}

/** One numbered step of a hand-off to another app. */
export function Step({ n, dim = false, children }: { n: number; dim?: boolean; children: ReactNode }) {
  return (
    <li className={`flex gap-3.5 transition-opacity duration-300 ${dim ? "opacity-50" : ""}`}>
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-elevated text-[13px] font-semibold text-ink tnum">{n}</span>
      <div className="min-w-0 flex-1 space-y-3 pt-0.5">{children}</div>
    </li>
  );
}
