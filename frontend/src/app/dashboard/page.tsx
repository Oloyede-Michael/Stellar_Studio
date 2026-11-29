"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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
import { StudioHomeLink, StudioToolsMenu } from "@/components/StudioToolsMenu";
import { ContractDeployment } from "@/components/ContractDeployment";
import { DashboardHome } from "@/components/dashboard/DashboardHome";
import { Button } from "@/components/ui/button";
import { Input, Textarea, inputVariants } from "@/components/ui/input";
import {
  loadWorkspace,
  PREVIEW_HEADER,
  workspaceRequest,
  type Project,
  type ProjectSummary,
  type ProjectTemplate,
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
  const [home, setHome] = useState(true);
  const projectHeading = useRef<HTMLHeadingElement>(null);
  const [source, setSource] = useState<Record<string, string>>({});
  const [agentEnabled, setAgentEnabled] = useState(false);
  const [working, setWorking] = useState(true);
  const [newProject, setNewProject] = useState(false);
  const [name, setName] = useState("");
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [templateId, setTemplateId] = useState("starter");
  const selectedTemplate = templates.find((template) => template.id === templateId);
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState("src/lib.rs");
  const [tab, setTab] = useState<Tab>("preview");
  const [error, setError] = useState("");
  const [showDeploy, setShowDeploy] = useState(false);
  const building = project?.status === "running";
  const activity = project?.activity ?? [];
  const buildSteps = building ? activity.slice(-8) : activity;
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
        setTemplates(workspace.templates ?? []);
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
    if (!home) projectHeading.current?.focus();
  }, [home, projectId]);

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

  function openProject(next: Project, initialPrompt = "") {
    receive(next);
    setFile("src/lib.rs");
    setTab("preview");
    setPrompt(initialPrompt);
    setShowDeploy(false);
    setHome(false);
  }

  function select(id: string) {
    if (id === project?.id) {
      setHome(false);
      return;
    }
    if (
      changed &&
      !window.confirm("Switch projects and discard unsaved edits?")
    )
      return;
    void perform(async () => {
      openProject(await workspaceRequest<Project>(`/projects/${id}`));
    });
  }

  function createProject(projectName: string, template?: ProjectTemplate) {
    if (
      changed &&
      !window.confirm("Open the new project and discard unsaved edits?")
    )
      return;
    const templateId = template?.id ?? "starter";
    const initialPrompt = template
      ? template.prompt ??
        `Build the ${template.name} Soroban project on Stellar Testnet. ${template.description} Include contract tests and a browser preview.`
      : "";
    void perform(async () => {
      const created = await workspaceRequest<{ id: string }>(
        "/projects",
        "POST",
        { name: projectName, template_id: templateId },
      );
      openProject(
        await workspaceRequest<Project>(`/projects/${created.id}`),
        initialPrompt,
      );
      setNewProject(false);
      setName("");
      setTemplateId("starter");
    });
  }

  function create(event: FormEvent) {
    event.preventDefault();
    createProject(name, selectedTemplate);
  }

  function allowTools() {
    return !changed || window.confirm("Leave the project with unsaved changes?");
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

  return (
    /* studio-shell */
    <div className="studio-shell min-h-screen text-[#f1edf7]">
      <StudioHeader />

      {/* studio-grid */}
      <div className="studio-grid grid grid-cols-[224px_minmax(0,1fr)] min-h-[calc(100vh-66px)]">
        {/* studio-sidebar */}
        <aside className="studio-sidebar studio-glass min-w-0 p-[19px_14px] border-r border-[#b990ed]/20 max-[720px]:max-h-[24vh] max-[720px]:overflow-y-auto max-[720px]:[scrollbar-width:thin]">
          <StudioHomeLink current={home} open={() => setHome(true)} />
          <div className="flex items-center justify-between gap-3">
            {/* studio-sidebar h2 */}
            <h2 className="text-[13px] font-[650]">Projects</h2>
            <Button
              size="sm"
              aria-label="New project"
              aria-expanded={newProject}
              data-sky-target=""
              disabled={working || building}
              onClick={() => setNewProject((open) => !open)}
            >
              <Plus size={17} />
            </Button>
          </div>
          {newProject && (
            <form className="grid gap-2 py-2" onSubmit={create}>
              <label
                className="text-xs text-neutral-300"
                htmlFor="project-name"
              >
                Project name
              </label>
              <Input
                className="w-full"
                id="project-name"
                required
                maxLength={80}
                placeholder="My Stellar app"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              {selectedTemplate && (
                <>
                  <label className="text-xs text-neutral-300" htmlFor="project-template">
                    Template
                  </label>
                  <select
                    id="project-template"
                    className={inputVariants({ className: "w-full" })}
                    value={templateId}
                    aria-describedby="project-template-description"
                    onChange={(event) => setTemplateId(event.target.value)}
                  >
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>{template.name}</option>
                    ))}
                  </select>
                  <p id="project-template-description" className="text-xs text-neutral-400">
                    {selectedTemplate.description}
                  </p>
                </>
              )}
              <Button variant="primary" disabled={working || building}>
                Create project
              </Button>
            </form>
          )}
          <nav aria-label="Saved projects" className="grid gap-1 py-2">
            {projects.map((item) => (
              /* studio-project — hover/active handled by globals.css */
              <button
                key={item.id}
                className="studio-project flex items-center gap-2.25 min-w-0 p-2.25 border border-transparent rounded-lg text-left text-[13px] cursor-pointer disabled:cursor-default disabled:opacity-55"
                aria-current={!home && project?.id === item.id ? "page" : undefined}
                data-sky-target=""
                disabled={working || building}
                onClick={() => select(item.id)}
              >
                <FolderOpen size={16} className="shrink-0 text-[#a993c9]" />
                <span className="truncate">{item.name}</span>
              </button>
            ))}
          </nav>
          <StudioToolsMenu allow={allowTools} />
          {/* studio-reference */}
          <a
            className="flex items-center gap-1.25 mt-3.5 text-[12px] text-[#b8a4d1]"
            href="https://developers.stellar.org/"
            target="_blank"
            rel="noreferrer"
          >
            Stellar documentation <ArrowUpRight size={13} />
          </a>
        </aside>

        {/* studio-main */}
        <main className="min-w-0 w-full max-w-375 p-[clamp(16px,3vw,34px)]">
          {error && (
            /* studio-alert */
            <div
              className="border border-[#633449] bg-[#211323] rounded-lg p-2.5 mb-3.5 text-[#ffd1e1] text-[13px]"
              role="alert"
            >
              {error}
            </div>
          )}
          {home || !project ? (
            <DashboardHome
              templates={templates}
              working={working}
              building={building}
              create={(template) => createProject(template.name, template)}
              allowTools={allowTools}
            />
          ) : (
            <>
              {/* studio-heading */}
              <div className="flex justify-between items-center gap-3 mb-4.75">
                <div>
                  <h1 ref={projectHeading} tabIndex={-1} className="text-[clamp(23px,3.5vw,37px)] font-[650] tracking-[-0.045em] wrap-anywhere focus-visible:outline-hidden">
                    {project.name}
                  </h1>
                  <p className="text-[13px] text-[#b7aebf]">
                    Source, contract tests and browser preview
                  </p>
                </div>
                {/* studio-status — data-state variants handled by globals.css */}
                <span
                  className="studio-status inline-flex items-center gap-1.75 border border-[#392e4d] rounded-[7px] text-[#d7c3ff] px-2.25 py-1.75 text-[12px] whitespace-nowrap"
                  data-state={project.status}
                  role="status"
                >
                  {labels[project.status]}
                </span>
              </div>

              {/* studio-content — responsive col breakpoint in globals.css */}
              <div className="studio-content grid grid-cols-[minmax(238px,0.7fr)_minmax(0,1.4fr)] gap-3.75">
                {/* studio-controls */}
                <section className="min-w-0 border border-[#302739] rounded-xl bg-[#110e17] p-3.75 grid gap-3.75 content-start">
                  {/* studio-controls form */}
                  <form
                    className="grid items-start gap-2.5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      update("agent");
                    }}
                  >
                    {/* studio-controls form label */}
                    <label
                      className="flex items-center gap-2 text-[14px] font-[650]"
                      htmlFor="studio-prompt"
                    >
                      <Sparkles size={16} /> Build with AI
                    </label>
                    <Textarea
                      className="w-full"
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
                    <Button
                      variant="primary"
                      disabled={
                        working || building || !agentEnabled || !prompt.trim()
                      }
                    >
                      Generate and test
                    </Button>
                  </form>

                  {/* studio-actions */}
                  <div className="flex flex-wrap gap-1.75">
                    <Button
                      disabled={working || building || !changed}
                      onClick={() => update("save")}
                    >
                      Save changes
                    </Button>
                    <Button
                      disabled={working || building}
                      onClick={() => update("build")}
                    >
                      <Play size={14} /> Build &amp; test
                    </Button>
                  </div>

                  {project.summary && (
                    <p className="whitespace-pre-wrap text-sm text-neutral-300">
                      {project.summary}
                    </p>
                  )}

                  {project.wasm_hash && !changed && (
                    /* studio-artifact */
                    <div className="border-t border-[#302739] pt-3.25 grid gap-2 justify-items-start">
                      <h2 className="text-[13px] font-[650]">Verified Wasm</h2>
                      <p
                        className="max-w-full truncate font-mono text-xs text-neutral-400"
                        title={project.wasm_hash}
                      >
                        {project.wasm_hash}
                      </p>
                      <Button asChild>
                        <a
                          href={`/studio-api/projects/${project.id}/wasm`}
                          download="contract.wasm"
                        >
                          <Download size={14} /> Download
                        </a>
                      </Button>
                      <Button
                        aria-expanded={showDeploy}
                        onClick={() => setShowDeploy((open) => !open)}
                      >
                        Deployment options
                      </Button>
                    </div>
                  )}
                </section>

                {/* studio-output */}
                <section className="min-w-0 border border-[#302739] rounded-xl bg-[#110e17]">
                  {/* studio-tabs — aria-pressed active style in globals.css */}
                  <nav
                    aria-label="Workspace views"
                    className="studio-tabs flex items-center gap-1.5 p-2.25 border-b border-[#302739]"
                  >
                    {tabs.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        className="flex items-center gap-1.25 px-2.25 py-1.75 text-[13px] rounded-md text-[#b8a8ca] cursor-pointer"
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
                      <div className="flex items-center gap-1.5 px-3.25 py-2.25 border-b border-[#302739]">
                        <FileCode2 size={16} />
                        <select
                          className="bg-[#171220] text-[#eee5f9] font-mono text-[13px] border-0"
                          aria-label="Workspace file"
                          value={file}
                          onChange={(event) => setFile(event.target.value)}
                        >
                          {Object.keys(source).map((path) => (
                            <option
                              key={path}
                              className="bg-[#171220] text-[#eee5f9]"
                            >
                              {path}
                            </option>
                          ))}
                        </select>
                        {changed && (
                          <span className="text-xs text-amber-300">
                            Unsaved
                          </span>
                        )}
                      </div>
                      {/* studio-editor */}
                      <textarea
                        className="w-full min-h-102.5 p-3.5 bg-[#0e0c13] rounded-b-xl text-[#e8d9ff] font-mono text-[13px] leading-[1.55]"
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
                    <div className="min-h-102.5 max-h-167.5 overflow-y-auto rounded-b-xl bg-[#0e0c13]">
                      {(building || activity.length > 0) && (
                        <section aria-label="Build activity" className="border-b border-[#302739] px-4 py-3.5">
                          <h2 className="text-sm font-semibold">
                            {building ? "Studio is building your project" : "Build activity"}
                          </h2>
                          {building && (
                            <p className="sr-only" role="status">
                              {activity.at(-1) ?? "Preparing your workspace"}
                            </p>
                          )}
                          <ol className="mt-2 grid gap-1.5 text-[13px] text-[#c9bdd5]">
                            {(buildSteps.length ? buildSteps : ["Preparing your workspace"]).map(
                              (label, index, events) => {
                                const active = building && index === events.length - 1;
                                return (
                                  <li key={`${label}-${index}`} aria-current={active ? "step" : undefined} className="flex items-start gap-2">
                                    <span aria-hidden="true" className={`mt-1.5 size-1.5 shrink-0 rounded-full ${active ? "bg-[#d9b7ff] motion-safe:animate-pulse" : "bg-[#70617e]"}`} />
                                    {label}
                                  </li>
                                );
                              },
                            )}
                          </ol>
                        </section>
                      )}
                      {(project.log || !building) && (
                        <pre className="p-3.5 font-mono text-[13px] leading-[1.55] whitespace-pre-wrap wrap-anywhere text-[#e8d9ff]">
                          {project.log || "Build the project to see compiler and test output."}
                        </pre>
                      )}
                    </div>
                  )}

                  {tab === "preview" &&
                    (project.preview ? (
                      <>
                        {changed && (
                          /* studio-preview-note */
                          <p className="px-2.5 py-1.5 text-[#ecd3a6] text-[12px]">
                            Showing the last built preview. Build again to see
                            your changes.
                          </p>
                        )}
                        {/* studio-frame */}
                        <iframe
                          title="Generated application preview"
                          sandbox="allow-scripts"
                          referrerPolicy="no-referrer"
                          className="block border-0 rounded-b-xl w-full h-110 bg-[#f3effa]"
                          srcDoc={PREVIEW_HEADER + project.preview}
                        />
                      </>
                    ) : (
                      /* studio-empty (reused) */
                      <div className="grid min-h-67.5 place-content-center justify-items-center gap-2.25 p-6 text-center">
                        <Box size={26} className="text-[#b49add]" />
                        <h2 className="text-[13px] font-[650]">
                          Application preview
                        </h2>
                        <p className="text-[13px] text-[#b7aebf]">
                          Run a build to preview the project&apos;s HTML, CSS
                          and JavaScript here.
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
