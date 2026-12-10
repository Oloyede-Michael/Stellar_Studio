import type { NewChain, ProjectChain } from "@/services/chains";

export type BuildStatus = "draft" | "running" | "passed" | "failed";
export type ProjectSummary = {
  id: string;
  name: string;
  chain?: ProjectChain;
  status: BuildStatus;
  updated_at: string;
};
export type Project = ProjectSummary & {
  source: Record<string, string>;
  log: string;
  activity?: string[];
  latest_request?: string;
  summary: string;
  preview: string | null;
  wasm_hash: string | null;
};

type WorkspaceSummary = {
  projects: ProjectSummary[];
  agent_enabled: boolean;
  chains?: NewChain[];
};

export async function workspaceRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const result = await fetch(`/studio-api${path}`, {
    method,
    cache: "no-store",
    headers: body
      ? { "Content-Type": "application/json", "X-Stella-Request": "1" }
      : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await result.json().catch(() => null);
  if (!result.ok)
    throw new Error(data?.error || "The workspace API is unavailable.");
  return data as T;
}

let bootstrap: Promise<WorkspaceSummary> | undefined;
export function loadWorkspace() {
  bootstrap ??= workspaceRequest<WorkspaceSummary>("/projects").finally(() => {
    bootstrap = undefined;
  });
  return bootstrap;
}

export const PREVIEW_HEADER =
  '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src data:; style-src data:; img-src data:; base-uri 'none'; form-action 'none'\">";
