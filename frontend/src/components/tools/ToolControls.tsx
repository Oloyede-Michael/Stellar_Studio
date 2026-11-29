"use client";

import {
  useState,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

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
      setError(
        failure instanceof Error ? failure.message : "The request failed.",
      );
    } finally {
      setRunning(false);
    }
  }
  return { result, error, running, run };
}

export function ToolForm<T extends ElementType = "div">({
  as,
  className,
  ...props
}: { as?: T } & ComponentPropsWithoutRef<T>) {
  const Comp = as ?? "div";
  return (
    <Comp
      className={cn(
        "grid gap-3.5 p-4.5 border border-[#302739] rounded-xl bg-[#110e17] max-w-218.75",
        className,
      )}
      {...props}
    />
  );
}

export function ToolNote({
  className,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      className={cn("text-[#bcadc8] text-[13px] leading-[1.55]", className)}
      {...props}
    />
  );
}

export function ToolActions({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div className={cn("flex flex-wrap gap-1.75", className)} {...props} />
  );
}

export function FieldGrid({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "grid grid-cols-[repeat(auto-fit,minmax(208px,1fr))] gap-2.5",
        className,
      )}
      {...props}
    />
  );
}

export function Alert({
  className,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "border border-[#633449] bg-[#211323] rounded-lg p-2.5 text-[#ffd1e1] text-[13px]",
        className,
      )}
      role="alert"
      {...props}
    />
  );
}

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
    className: cn("w-full", mono && "font-mono"),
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
    <label className="grid content-start gap-1.25 text-[13px] text-[#e5dced]">
      {label}
      {multiline ? <Textarea {...props} rows={4} /> : <Input {...props} />}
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
    <Button
      type="button"
      variant={primary ? "primary" : "default"}
      onClick={run}
      disabled={disabled}
    >
      {children}
    </Button>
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

  if (error) return <Alert>{error}</Alert>;

  if (busy) return <ToolNote role="status">Working…</ToolNote>;

  if (value === undefined) return null;

  return (
    <section className="min-w-0 grid gap-2 border-t border-[#302739] pt-3.5">
      <div className="flex flex-wrap justify-between gap-2 items-center">
        <h2 className="flex items-center gap-2 text-[14px] font-[650]">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          <ToolNote role="status">{feedback}</ToolNote>
          <Action run={copy}>Copy</Action>
        </div>
      </div>
      <pre className="max-h-121.25 overflow-auto bg-[#0c0910] text-[#e2d2f3] border border-[#302739] rounded-lg p-3 whitespace-pre-wrap wrap-anywhere font-mono text-[12px] leading-[1.55]">
        {content}
      </pre>
    </section>
  );
}
