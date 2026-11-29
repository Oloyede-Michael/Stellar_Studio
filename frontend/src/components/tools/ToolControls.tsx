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
    try {
      setResult(await task());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request failed.");
    } finally {
      setRunning(false);
    }
  }
  return { result, error, running, run };
}

/* ─── Shared class strings ──────────────────────────────────────────────── */
const btn =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55";
const btnPrimary =
  "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#dfccff] rounded-lg bg-[#dfccff] text-[#201334] text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55";
const inputCls =
  "py-[8px] px-[9px] border border-[#3b3048] rounded-lg bg-[#0e0b14] text-[#f1edf7] text-[13px]";

export function Field({
  label,
  value,
  change,
  placeholder,
  multiline,
  mono = false,
  maxLength = 4096,
  readOnly,
}: {
  label: string;
  value: string;
  change?: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
  mono?: boolean;
  maxLength?: number;
  readOnly?: boolean;
}) {
  const props = {
    className: `${inputCls} w-full${mono ? " font-mono" : ""}`,
    value,
    placeholder,
    readOnly,
    maxLength,
    spellCheck: false as const,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => change?.(event.target.value),
  };
  return (
    /* studio-field */
    <label className="grid content-start gap-[5px] text-[13px] text-[#e5dced]">
      {label}
      {multiline ? <textarea {...props} rows={4} /> : <input {...props} />}
    </label>
  );
}

export function Action({
  children,
  run,
  disabled,
  primary = false,
}: {
  children: ReactNode;
  run: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      className={primary ? btnPrimary : btn}
      onClick={run}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function Result({
  value,
  error,
  busy,
  title = "Result",
}: {
  value?: unknown;
  error?: string;
  busy?: boolean;
  title?: string;
}) {
  const [feedback, setFeedback] = useState("");
  const content =
    typeof value === "string"
      ? value
      : value === undefined
        ? ""
        : JSON.stringify(value, null, 2);

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setFeedback("Copied");
    } catch {
      setFeedback("Clipboard unavailable");
    }
  }

  /* studio-alert */
  if (error)
    return (
      <p
        className="border border-[#633449] bg-[#211323] rounded-lg p-[10px] text-[#ffd1e1] text-[13px]"
        role="alert"
      >
        {error}
      </p>
    );

  /* studio-tool-note (busy) */
  if (busy)
    return (
      <p className="text-[#bcadc8] text-[13px] leading-[1.55]" role="status">
        Working…
      </p>
    );

  if (value === undefined) return null;

  return (
    /* studio-tool-result */
    <section className="min-w-0 grid gap-[8px] border-t border-[#302739] pt-[14px]">
      <div className="flex flex-wrap justify-between gap-2 items-center">
        {/* studio-tool-result h2 */}
        <h2 className="flex items-center gap-[8px] text-[14px] font-[650]">{title}</h2>
        <div className="flex items-center gap-2">
          <span className="text-[#bcadc8] text-[13px] leading-[1.55]" role="status">
            {feedback}
          </span>
          <Action run={copy}>Copy</Action>
        </div>
      </div>
      {/* studio-tool-result pre */}
      <pre className="max-h-[485px] overflow-auto bg-[#0c0910] text-[#e2d2f3] border border-[#302739] rounded-lg p-[12px] whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12px] leading-[1.55]">
        {content}
      </pre>
    </section>
  );
}
