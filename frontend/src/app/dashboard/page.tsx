"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Box,
  Code2,
  Download,
  FileCode2,
  FolderOpen,
  Play,
  Plus,
  Sparkles,
  Terminal,
} from "lucide-react";
import { StudioHeader } from "@/components/StudioHeader";
import { StudioToolsMenu } from "@/components/StudioToolsMenu";
import { ContractDeployment } from "@/components/ContractDeployment";
import {
  loadWorkspace,
  PREVIEW_HEADER,
  workspaceRequest,
  type Project,
  type ProjectSummary,
} from "@/services/workspace";

const labels = {
  draft: "Draft",
  running: "Building",
  passed: "Passed",
  failed: "Failed",
};
const tabs = [
  { id: "preview", label: "Preview", icon: Box },
  { id: "code", label: "Source", icon: Code2 },
  { id: "logs", label: "Build log", icon: Terminal },
] as const;
type Tab = (typeof tabs)[number]["id"];

export default function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [source, setSource] = useState<Record<string, string>>({});
  const [agentEnabled, setAgentEnabled] = useState(false);
  const [working, setWorking] = useState(true);
  const [newProject, setNewProject] = useState(false);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState("src/lib.rs");
  const [tab, setTab] = useState<Tab>("preview");
  const [error, setError] = useState("");
  const [showDeploy, setShowDeploy] = useState(false);
  const building = project?.status === "running";
  const changed =
    project !== null &&
    Object.keys(source).some((path) => source[path] !== project.source[path]);

  function receive(next: Project) {
    setProject(next);
    setSource(next.source);
    setProjects((items) => {
      const summary = {
        id: next.id,
        name: next.name,
        status: next.status,
        updated_at: next.updated_at,
      };
      const known = items.some((item) => item.id === next.id);
      return known
        ? items.map((item) => (item.id === next.id ? summary : item))
        : [summary, ...items];
    });
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const workspace = await loadWorkspace();
        if (!active) return;
        setProjects(workspace.projects);
        setAgentEnabled(workspace.agent_enabled);
        if (workspace.projects[0]) {
          const next = await workspaceRequest<Project>(
            `/projects/${workspace.projects[0].id}`,
          );
          if (active) receive(next);
        } else setNewProject(true);
      } catch (failure) {
        if (active)
          setError(
            failure instanceof Error
              ? failure.message
              : "Workspace could not be loaded.",
          );
      } finally {
        if (active) setWorking(false);
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, []);

  const projectId = project?.id;
  useEffect(() => {
    if (!projectId || !building) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await workspaceRequest<Project>(`/projects/${projectId}`);
        if (!active) return;
        receive(next);
        if (next.status === "running") timer = setTimeout(poll, 2000);
        else setTab(next.status === "passed" ? "preview" : "logs");
      } catch (failure) {
        if (!active) return;
        setError(
          failure instanceof Error
            ? failure.message
            : "Build status is unavailable.",
        );
        timer = setTimeout(poll, 5000);
      }
    }
    timer = setTimeout(poll, 1500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [building, projectId]);

  async function perform(task: () => Promise<void>) {
    setWorking(true);
    setError("");
    try {
      await task();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "The request failed.",
      );
    } finally {
      setWorking(false);
    }
  }

  function select(id: string) {
    if (
      changed &&
      !window.confirm("Switch projects and discard unsaved edits?")
    )
      return;
    void perform(async () => {
      receive(await workspaceRequest<Project>(`/projects/${id}`));
      setTab("preview");
      setPrompt("");
      setShowDeploy(false);
    });
  }

  function create(event: FormEvent) {
    event.preventDefault();
    if (
      changed &&
      !window.confirm("Open the new project and discard unsaved edits?")
    )
      return;
    void perform(async () => {
      const created = await workspaceRequest<{ id: string }>(
        "/projects",
        "POST",
        { name },
      );
      receive(await workspaceRequest<Project>(`/projects/${created.id}`));
      setNewProject(false);
      setName("");
      setPrompt("");
      setShowDeploy(false);
      setTab("preview");
    });
  }

  function update(action: "save" | "build" | "agent") {
    if (!project) return;
    const path = `/projects/${project.id}`;
    void perform(async () => {
      if (action === "save") await workspaceRequest(path, "PUT", { source });
      else
        await workspaceRequest(`${path}/build`, "POST", {
          source,
          prompt: action === "agent" ? prompt.trim() : "",
        });
      receive(await workspaceRequest<Project>(path));
      if (action !== "save") {
        setShowDeploy(false);
        setTab("logs");
      }
    });
  }

  /* ─── Shared class strings (DRY) ──────────────────────────────────────── */
  const btn =
    "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55";
  const btnPrimary =
    "min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] py-[6px] border border-[#dfccff] rounded-lg bg-[#dfccff] text-[#201334] text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55";
  const input =
    "py-[8px] px-[9px] border border-[#3b3048] rounded-lg bg-[#0e0b14] text-[#f1edf7] text-[13px]";

  return (
    /* studio-shell */
    <div className="studio-shell min-h-screen bg-[#09080c] text-[#f1edf7]">
      <StudioHeader />

      {/* studio-grid */}
      <div className="studio-grid grid [grid-template-columns:224px_minmax(0,1fr)] min-h-[calc(100vh-66px)]">
        {/* studio-sidebar */}
        <aside className="min-w-0 p-[19px_14px] border-r border-[#292431] bg-[#0d0b12]">
          <div className="flex items-center justify-between gap-3">
            {/* studio-sidebar h2 */}
            <h2 className="text-[13px] font-[650]">Projects</h2>
            {/* studio-icon (smaller variant of btn) */}
            <button
              className="min-h-[28px] inline-flex items-center justify-center gap-[7px] px-[6px] py-[3px] border border-[#3b3346] rounded-lg bg-[#191520] text-[13px] font-[550] cursor-pointer hover:border-[#a58acb] disabled:cursor-default disabled:opacity-55"
              aria-label="New project"
              disabled={working || building}
              onClick={() => setNewProject((open) => !open)}
            >
              <Plus size={17} />
            </button>
          </div>
          {newProject && (
            <form className="grid gap-2 py-2" onSubmit={create}>
              <label className="text-xs text-neutral-300" htmlFor="project-name">
                Project name
              </label>
              <input
                className={`${input} w-full`}
                id="project-name"
                required
                maxLength={80}
                placeholder="My Stellar app"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button className={btnPrimary} disabled={working || building}>
                Create project
              </button>
            </form>
          )}
          <nav aria-label="Saved projects" className="grid gap-1 py-2">
            {projects.map((item) => (
              /* studio-project — hover/active handled by globals.css */
              <button
                key={item.id}
                className="studio-project flex items-center gap-[9px] min-w-0 p-[9px] border border-transparent rounded-lg text-left text-[13px] cursor-pointer disabled:cursor-default disabled:opacity-55"
                aria-current={project?.id === item.id ? "page" : undefined}
                disabled={working || building}
                onClick={() => select(item.id)}
              >
                <FolderOpen size={16} className="shrink-0 text-[#a993c9]" />
                <span className="truncate">{item.name}</span>
              </button>
            ))}
          </nav>
          <StudioToolsMenu
            allow={() =>
              !changed ||
              window.confirm("Leave the project with unsaved changes?")
            }
          />
          {/* studio-reference */}
          <a
            className="flex items-center gap-[5px] mt-[14px] text-[12px] text-[#b8a4d1]"
            href="https://developers.stellar.org/"
            target="_blank"
            rel="noreferrer"
          >
            Stellar documentation <ArrowUpRight size={13} />
          </a>
        </aside>

        {/* studio-main */}
        <main className="min-w-0 w-full max-w-[1500px] p-[clamp(16px,3vw,34px)]">
          {error && (
            /* studio-alert */
            <div
              className="border border-[#633449] bg-[#211323] rounded-lg p-[10px] mb-[14px] text-[#ffd1e1] text-[13px]"
              role="alert"
            >
              {error}
            </div>
          )}
          {!project ? (
            /* studio-empty */
            <div className="grid min-h-[270px] place-content-center justify-items-center gap-[9px] p-[24px] text-center">
              <Box size={29} className="text-[#b49add]" />
              <h1 className="text-[clamp(23px,3.5vw,37px)] font-[650] tracking-[-0.045em] [overflow-wrap:anywhere]">
                Your workspace
              </h1>
              <p className="text-[13px] text-[#b7aebf]">
                {working
                  ? "Loading your saved projects…"
                  : "Create a project to build a contract and preview its interface."}
              </p>
            </div>
          ) : (
            <>
              {/* studio-heading */}
              <div className="flex justify-between items-center gap-[12px] mb-[19px]">
                <div>
                  <h1 className="text-[clamp(23px,3.5vw,37px)] font-[650] tracking-[-0.045em] [overflow-wrap:anywhere]">
                    {project.name}
                  </h1>
                  <p className="text-[13px] text-[#b7aebf]">
                    Source, contract tests and browser preview
                  </p>
                </div>
                {/* studio-status — data-state variants handled by globals.css */}
                <span
                  className="studio-status inline-flex items-center gap-[7px] border border-[#392e4d] rounded-[7px] text-[#d7c3ff] px-[9px] py-[7px] text-[12px] whitespace-nowrap"
                  data-state={project.status}
                  role="status"
                >
                  {labels[project.status]}
                </span>
              </div>

              {/* studio-content — responsive col breakpoint in globals.css */}
              <div className="studio-content grid [grid-template-columns:minmax(238px,0.7fr)_minmax(0,1.4fr)] gap-[15px]">
                {/* studio-controls */}
                <section className="min-w-0 border border-[#302739] rounded-xl bg-[#110e17] p-[15px] grid gap-[15px] content-start">
                  {/* studio-controls form */}
                  <form
                    className="grid items-start gap-[10px]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      update("agent");
                    }}
                  >
                    {/* studio-controls form label */}
                    <label
                      className="flex items-center gap-[8px] text-[14px] font-[650]"
                      htmlFor="studio-prompt"
                    >
                      <Sparkles size={16} /> Build with AI
                    </label>
                    <textarea
                      className={`${input} w-full`}
                      id="studio-prompt"
                      rows={4}
                      placeholder="Describe a contract and the interface you want…"
                      maxLength={8000}
                      value={prompt}
                      disabled={working || building}
                      onChange={(event) => setPrompt(event.target.value)}
                    />
                    {!agentEnabled && (
                      <p className="text-xs text-amber-300">
                        Set up a model endpoint to build with AI.
                      </p>
                    )}
                    <button
                      className={btnPrimary}
                      disabled={
                        working || building || !agentEnabled || !prompt.trim()
                      }
                    >
                      Generate and test
                    </button>
                  </form>

                  {/* studio-actions */}
                  <div className="flex flex-wrap gap-[7px]">
                    <button
                      className={btn}
                      disabled={working || building || !changed}
                      onClick={() => update("save")}
                    >
                      Save changes
                    </button>
                    <button
                      className={btn}
                      disabled={working || building}
                      onClick={() => update("build")}
                    >
                      <Play size={14} /> Build &amp; test
                    </button>
                  </div>

                  {project.summary && (
                    <p className="whitespace-pre-wrap text-sm text-neutral-300">
                      {project.summary}
                    </p>
                  )}

                  {project.wasm_hash && !changed && (
                    /* studio-artifact */
                    <div className="border-t border-[#302739] pt-[13px] grid gap-[8px] justify-items-start">
                      <h2 className="text-[13px] font-[650]">Verified Wasm</h2>
                      <p
                        className="max-w-full truncate font-mono text-xs text-neutral-400"
                        title={project.wasm_hash}
                      >
                        {project.wasm_hash}
                      </p>
                      <a className={btn} href={`/studio-api/projects/${project.id}/wasm`} download="contract.wasm">
                        <Download size={14} /> Download
                      </a>
                      <button
                        className={btn}
                        aria-expanded={showDeploy}
                        onClick={() => setShowDeploy((open) => !open)}
                      >
                        Deployment options
                      </button>
                    </div>
                  )}
                </section>

                {/* studio-output */}
                <section className="min-w-0 border border-[#302739] rounded-xl bg-[#110e17]">
                  {/* studio-tabs — aria-pressed active style in globals.css */}
                  <nav
                    aria-label="Workspace views"
                    className="studio-tabs flex items-center gap-[6px] p-[9px] border-b border-[#302739]"
                  >
                    {tabs.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        className="flex items-center gap-[5px] px-[9px] py-[7px] text-[13px] rounded-[6px] text-[#b8a8ca] cursor-pointer"
                        aria-pressed={tab === id}
                        onClick={() => setTab(id)}
                      >
                        <Icon size={15} /> {label}
                      </button>
                    ))}
                  </nav>

                  {tab === "code" && (
                    <>
                      {/* studio-file-bar */}
                      <div className="flex items-center gap-[6px] px-[13px] py-[9px] border-b border-[#302739]">
                        <FileCode2 size={16} />
                        <select
                          className="bg-[#171220] text-[#eee5f9] font-mono text-[13px] border-0"
                          aria-label="Workspace file"
                          value={file}
                          onChange={(event) => setFile(event.target.value)}
                        >
                          {Object.keys(source).map((path) => (
                            <option key={path} className="bg-[#171220] text-[#eee5f9]">
                              {path}
                            </option>
                          ))}
                        </select>
                        {changed && (
                          <span className="text-xs text-amber-300">Unsaved</span>
                        )}
                      </div>
                      {/* studio-editor */}
                      <textarea
                        className="w-full min-h-[410px] p-[14px] bg-[#0e0c13] rounded-b-xl text-[#e8d9ff] font-mono text-[13px] leading-[1.55]"
                        aria-label={`Edit ${file}`}
                        spellCheck={false}
                        value={source[file] ?? ""}
                        disabled={working || building}
                        onChange={(event) =>
                          setSource({ ...source, [file]: event.target.value })
                        }
                      />
                    </>
                  )}

                  {tab === "logs" && (
                    /* studio-logs */
                    <pre
                      className="w-full min-h-[410px] p-[14px] bg-[#0e0c13] rounded-b-xl text-[#e8d9ff] font-mono text-[13px] leading-[1.55] whitespace-pre-wrap [overflow-wrap:anywhere] max-h-[670px] overflow-y-auto"
                      aria-live="polite"
                    >
                      {building
                        ? "The isolated Modal workspace is building your project. Results will appear here."
                        : project.log ||
                          "Build the project to see compiler and test output."}
                    </pre>
                  )}

                  {tab === "preview" &&
                    (project.preview ? (
                      <>
                        {changed && (
                          /* studio-preview-note */
                          <p className="px-[10px] py-[6px] text-[#ecd3a6] text-[12px]">
                            Showing the last built preview. Build again to see
                            your changes.
                          </p>
                        )}
                        {/* studio-frame */}
                        <iframe
                          title="Generated application preview"
                          sandbox="allow-scripts"
                          referrerPolicy="no-referrer"
                          className="block border-0 rounded-b-xl w-full h-[440px] bg-[#f3effa]"
                          srcDoc={PREVIEW_HEADER + project.preview}
                        />
                      </>
                    ) : (
                      /* studio-empty (reused) */
                      <div className="grid min-h-[270px] place-content-center justify-items-center gap-[9px] p-[24px] text-center">
                        <Box size={26} className="text-[#b49add]" />
                        <h2 className="text-[13px] font-[650]">Application preview</h2>
                        <p className="text-[13px] text-[#b7aebf]">
                          Run a build to preview the project's HTML, CSS and
                          JavaScript here.
                        </p>
                      </div>
                    ))}
                </section>
              </div>

              {showDeploy && project.wasm_hash && !changed && (
                <ContractDeployment
                  key={project.id + project.wasm_hash}
                  projectId={project.id}
                  artifactHash={project.wasm_hash}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
