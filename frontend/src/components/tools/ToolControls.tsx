"use client";

import { useState, type ReactNode } from "react";

export function useToolTask() {
  const [result, setResult] = useState<unknown>();
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  async function run(task: () => unknown | Promise<unknown>) {
    setRunning(true);
    setError("");
    setResult(undefined);
    try { setResult(await task()); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "The request failed."); }
    finally { setRunning(false); }
  }
  return { result, error, running, run };
}

export function Field({
  label, value, change, placeholder, multiline, mono = false, maxLength = 4096, readOnly,
}: {
  label: string; value: string; change?: (next: string) => void; placeholder?: string;
  multiline?: boolean; mono?: boolean; maxLength?: number; readOnly?: boolean;
}) {
  const props = {
    className: `studio-input w-full${mono ? " font-mono" : ""}`, value, placeholder,
    readOnly, maxLength, spellCheck: false,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change?.(event.target.value),
  };
  return <label className="studio-field">{label}{multiline ? <textarea {...props} rows={4} /> : <input {...props} />}</label>;
}

export function Action({ children, run, disabled, primary = false }: {
  children: ReactNode; run: () => void; disabled?: boolean; primary?: boolean;
}) {
  return <button type="button" className={`studio-button${primary ? " studio-primary" : ""}`} onClick={run} disabled={disabled}>{children}</button>;
}

export function Result({ value, error, busy, title = "Result" }: {
  value?: unknown; error?: string; busy?: boolean; title?: string;
}) {
  const [feedback, setFeedback] = useState("");
  const content = typeof value === "string" ? value : value === undefined ? "" : JSON.stringify(value, null, 2);
  async function copy() {
    try { await navigator.clipboard.writeText(content); setFeedback("Copied"); }
    catch { setFeedback("Clipboard unavailable"); }
  }
  if (error) return <p className="studio-alert" role="alert">{error}</p>;
  if (busy) return <p className="studio-tool-note" role="status">Working…</p>;
  if (value === undefined) return null;
  return <section className="studio-tool-result">
    <div className="flex flex-wrap justify-between gap-2 items-center">
      <h2>{title}</h2>
      <div className="flex items-center gap-2"><span className="studio-tool-note" role="status">{feedback}</span><Action run={copy}>Copy</Action></div>
    </div>
    <pre>{content}</pre>
  </section>;
}
