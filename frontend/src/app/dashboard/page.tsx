"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Code2,
  Download,
  FileCode2,
  FolderOpen,
  Play,
  Plus,
  Sparkles,
  X,
  Wallet,
} from "lucide-react";
import { StudioHeader } from "@/components/StudioHeader";
import { BrandLogo } from "@/components/brand-logo";
import { StudioHomeLink, StudioToolsMenu } from "@/components/StudioToolsMenu";
import { ContractDeployment } from "@/components/ContractDeployment";
import { DashboardHome } from "@/components/dashboard/DashboardHome";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { useWallet } from "@/context/WalletContext";
import { AuthControl } from "@/components/auth/AuthControl";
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
  passed: "Ready",
  failed: "Needs attention",
};
const tabs = [
  { id: "preview", label: "Preview", icon: Box },
  { id: "code", label: "Source", icon: Code2 },
] as const;
type Tab = (typeof tabs)[number]["id"];

export default function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  const [project, setProject] = useState<Project | null>(null);
  const [home, setHome] = useState(true);
  const projectHeading = useRef<HTMLHeadingElement>(null);
  const [source, setSource] = useState<Record<string, string>>({});
  const [agentEnabled, setAgentEnabled] = useState(false);
  const [working, setWorking] = useState(true);
  const [newProjectPrompt, setNewProjectPrompt] = useState<string | null>(null);
  const projectNameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [homePrompt, setHomePrompt] = useState("");
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState("src/lib.rs");
  const [tab, setTab] = useState<Tab>("preview");
  const [error, setError] = useState("");
  const [showDeploy, setShowDeploy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const building = project?.status === "running";
  const ready = project?.status === "passed";
  const activity = project?.activity ?? [];
  const currentStep = activity.at(-1) ?? "Preparing your workspace";
  const hasConversation = Boolean(
    project?.latest_request ||
    building ||
    activity.length ||
    project?.summary ||
    project?.log,
  );
  const starting = project?.status === "draft" && !hasConversation;
  const canGenerate =
    agentEnabled && !working && !building && Boolean(prompt.trim());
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
    if (newProjectPrompt !== null) projectNameInput.current?.focus();
  }, [newProjectPrompt]);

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
        else if (next.status === "passed") setTab("preview");
      } catch {
        if (!active) return;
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

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  function openProject(next: Project, initialPrompt = "") {
    receive(next);
    setFile("src/lib.rs");
    setTab("preview");
    setPrompt(initialPrompt);
    setShowDeploy(false);
    setHome(false);
    setMobileMenuOpen(false);
  }

  function select(id: string) {
    if (id === project?.id) {
      setHome(false);
      setMobileMenuOpen(false);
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

  function startProject(initialPrompt: string) {
    setMobileMenuOpen(true);
    if (newProjectPrompt === initialPrompt) {
      projectNameInput.current?.focus();
      return;
    }
    setNewProjectPrompt(initialPrompt);
  }

  function create(event: FormEvent) {
    event.preventDefault();
    const projectName = name.trim();
    if (!projectName || newProjectPrompt === null || working || building)
      return;
    if (
      changed &&
      !window.confirm("Open the new project and discard unsaved edits?")
    )
      return;
    void perform(async () => {
      const created = await workspaceRequest<{ id: string }>(
        "/projects",
        "POST",
        { name: projectName },
      );
      openProject(
        await workspaceRequest<Project>(`/projects/${created.id}`),
        newProjectPrompt,
      );
      setNewProjectPrompt(null);
      setName("");
    });
  }

  function allowTools() {
    return (
      !changed || window.confirm("Leave the project with unsaved changes?")
    );
  }

  function update(action: "save" | "build" | "agent") {
    if (!project) return;
    const path = `/projects/${project.id}`;
    void perform(async () => {
      if (action === "save") {
        await workspaceRequest(path, "PUT", { source });
        receive(await workspaceRequest<Project>(path));
        return;
      }
      const request = action === "agent" ? prompt.trim() : "";
      await workspaceRequest(`${path}/build`, "POST", {
        source,
        prompt: request,
      });
      receive({
        ...project,
        source,
        status: "running",
        activity: [],
        log: "",
        summary: "",
        latest_request: request || project.latest_request,
        preview: null,
        wasm_hash: null,
      });
      if (request) setPrompt("");
      setShowDeploy(false);
    });
  }

  const buildButton = (
    <Button
      type="button"
      className={
        starting
          ? "justify-self-end border-transparent bg-transparent text-[#c6b4dc] hover:text-[#f1edf7]"
          : undefined
      }
      disabled={working}
      onClick={() => update("build")}
    >
      <Play size={14} aria-hidden="true" /> Build &amp; test
    </Button>
  );

  return (
    /* studio-shell */
    <div className="studio-shell flex flex-col h-full overflow-hidden text-[#f1edf7]">
      <StudioHeader
        menuOpen={mobileMenuOpen}
        onMenuToggle={() => setMobileMenuOpen((open) => !open)}
      />

      {/* studio-grid */}
      <div className="studio-grid grid grid-cols-[224px_minmax(0,1fr)] flex-1 min-h-0 overflow-hidden">
        {mobileMenuOpen && (
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-30 bg-black/65 backdrop-blur-xs min-[721px]:hidden"
          />
        )}
        {/* studio-sidebar */}
        <aside
          className={`studio-sidebar studio-glass min-w-0 p-[19px_14px] border-r border-[#b990ed]/20 h-full overflow-y-auto scrollbar-thin shrink-0 max-[720px]:fixed max-[720px]:inset-y-0 max-[720px]:left-0 max-[720px]:z-40 max-[720px]:w-[min(280px,82vw)] max-[720px]:bg-[#110c19]/95 max-[720px]:shadow-[12px_0_36px_rgba(0,0,0,0.65)] max-[720px]:transition-transform max-[720px]:duration-200 max-[720px]:ease-out ${
            mobileMenuOpen
              ? "max-[720px]:translate-x-0"
              : "max-[720px]:-translate-x-full max-[720px]:pointer-events-none"
          }`}
        >
          <div className="hidden max-[720px]:flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#b990ed]/15">
            {/* <span className="text-xs font-semibold uppercase tracking-wider text-[#c9a8f3]">
              Menuss
            </span> */}
            <BrandLogo />
            <Button
              type="button"
              size="sm"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="size-7.5 p-0"
            >
              <X size={15} />
            </Button>
          </div>
          <StudioHomeLink
            current={home}
            open={() => {
              setHome(true);
              setMobileMenuOpen(false);
            }}
          />
          <div className="flex items-center justify-between gap-3">
            {/* studio-sidebar h2 */}
            <h2 className="text-[13px] font-[650]">Projects</h2>
            <Button
              size="sm"
              aria-label="New project"
              aria-expanded={newProjectPrompt !== null}
              data-sky-target=""
              disabled={working || building}
              onClick={() =>
                setNewProjectPrompt((draft) => (draft === null ? "" : null))
              }
            >
              <Plus size={17} />
            </Button>
          </div>
          {newProjectPrompt !== null && (
            <form className="grid gap-2 py-2" onSubmit={create}>
              <label
                className="text-xs text-neutral-300"
                htmlFor="project-name"
              >
                Project name
              </label>
              <Input
                ref={projectNameInput}
                className="w-full"
                id="project-name"
                required
                maxLength={80}
                placeholder="My Stellar app"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <Button
                variant="primary"
                disabled={working || building || !name.trim()}
              >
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
                aria-current={
                  !home && project?.id === item.id ? "page" : undefined
                }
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
          <div className="flex-wrap items-center gap-2 flex min-[721px]:hidden mt-2">
            <AuthControl />
            <Button
              type="button"
              variant="primary"
              disabled={wallet.isConnecting}
              aria-expanded={wallet.walletAddress ? open : undefined}
              aria-haspopup={wallet.walletAddress ? undefined : "dialog"}
              onClick={() => {
                if (wallet.walletAddress) setOpen(!open);
                else void wallet.connect();
              }}
            >
              <Wallet size={15} />
              {wallet.isConnecting
                ? "Connecting…"
                : wallet.walletAddress
                  ? `${wallet.walletAddress.slice(0, 5)}…${wallet.walletAddress.slice(-4)}`
                  : "Connect wallet"}
            </Button>
          </div>
        </aside>

        {/* studio-main */}
        <main className="studio-main min-w-0 flex-1 p-[clamp(16px,3vw,34px)] h-full overflow-y-auto scrollbar-thin">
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
              prompt={homePrompt}
              setPrompt={setHomePrompt}
              canStart={!working && !building}
              startProject={startProject}
              allowTools={allowTools}
            />
          ) : (
            <div
              className={`mx-auto grid w-full ${starting ? "max-w-4xl gap-3 pt-5 sm:pt-12" : "max-w-280 gap-5 py-2.5 sm:gap-6 sm:py-4"}`}
            >
              {/* studio-heading */}
              <div
                className={`flex items-start justify-between gap-3 ${starting ? "mb-5 sm:mb-7" : ""}`}
              >
                <div className="min-w-0">
                  {starting && (
                    <p className="mb-2.5 text-sm font-medium wrap-anywhere text-[#cab9df]">
                      {project.name}
                    </p>
                  )}
                  <h1
                    ref={projectHeading}
                    tabIndex={-1}
                    className={`font-[650] tracking-[-0.045em] wrap-anywhere focus-visible:outline-hidden ${starting ? "text-[clamp(32px,4.5vw,50px)] leading-[1.1]" : "text-[clamp(23px,3.5vw,37px)]"}`}
                  >
                    {starting ? "Build something on Stellar" : project.name}
                  </h1>
                  {starting && (
                    <p className="mt-3 text-sm leading-relaxed text-[#d2c5df] sm:text-base">
                      Tell Studio what your app should do and who will use it.
                    </p>
                  )}
                </div>
                {/* studio-status — data-state variants handled by globals.css */}
                {!starting && (
                  <span
                    className="studio-status inline-flex items-center gap-1.75 border border-[#392e4d] rounded-[7px] text-[#d7c3ff] px-2.25 py-1.75 text-[12px] whitespace-nowrap"
                    data-state={project.status}
                    role="status"
                  >
                    {labels[project.status]}
                  </span>
                )}
              </div>

              <section
                aria-label={
                  starting ? "New project prompt" : "Build conversation"
                }
                className={`studio-glass min-w-0 border border-[#b990ed]/25 ${starting ? "rounded-[22px] focus-within:border-[#b990ed]/60" : "rounded-2xl"}`}
              >
                {hasConversation && (
                  <div className="grid gap-5 border-b border-[#b990ed]/15 px-4 py-5 sm:px-6 sm:py-6">
                    {project.latest_request && (
                      <div
                        aria-label="Your request"
                        className="ml-auto max-w-[min(90%,42rem)] rounded-2xl rounded-tr-md border border-[#b990ed]/20 bg-[#38254f]/55 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere"
                      >
                        {project.latest_request}
                      </div>
                    )}
                    {(building ||
                      activity.length > 0 ||
                      project.summary ||
                      project.log) && (
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="grid size-8 shrink-0 place-items-center rounded-full border border-[#b990ed]/25 bg-[#241732] text-[#c9a8f3]"
                        >
                          {building ? (
                            <span className="studio-build-moon size-4" />
                          ) : (
                            <Sparkles size={15} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="pt-1 font-semibold">
                            {building
                              ? "Studio is building your project"
                              : ready
                                ? "Your project is ready"
                                : "Studio"}
                          </p>
                          {building && (
                            <div className="mt-2 grid gap-1.5 text-[#c9bdd5]">
                              {activity.slice(-4, -1).map((label, index) => (
                                <p
                                  key={`${label}-${index}`}
                                  className="text-[13px] text-[#a79bb4]"
                                >
                                  {label}
                                </p>
                              ))}
                              <p aria-live="polite" className="text-[#f1e4ff]">
                                {currentStep}
                              </p>
                            </div>
                          )}
                          {!building && project.summary && (
                            <p className="mt-2 leading-relaxed whitespace-pre-wrap text-[#c9bdd5]">
                              {project.summary}
                            </p>
                          )}
                          {!building &&
                            (project.log || activity.length > 0) && (
                              <details className="mt-2 text-[13px] text-[#c9bdd5]">
                                <summary className="cursor-pointer">
                                  Build details
                                </summary>
                                {activity.length > 0 && (
                                  <ul className="mt-2 list-disc space-y-1 pl-4">
                                    {activity.map((label, index) => (
                                      <li key={`${label}-${index}`}>{label}</li>
                                    ))}
                                  </ul>
                                )}
                                {project.log && (
                                  <pre className="mt-3 max-h-80 overflow-y-auto rounded-lg bg-black/20 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere">
                                    {project.log}
                                  </pre>
                                )}
                              </details>
                            )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <form
                  className={
                    starting
                      ? "grid gap-1.5 p-3.5 sm:p-5"
                      : "grid gap-2.5 p-3.5 sm:p-4.5"
                  }
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (canGenerate) update("agent");
                  }}
                >
                  <label
                    className={
                      starting
                        ? "sr-only"
                        : "flex items-center gap-2 px-1.5 text-sm font-semibold"
                    }
                    htmlFor="studio-prompt"
                  >
                    {starting ? (
                      "What are you building?"
                    ) : (
                      <>
                        <Sparkles
                          size={16}
                          className="text-[#c9a8f3]"
                          aria-hidden="true"
                        />{" "}
                        Build with AI
                      </>
                    )}
                  </label>
                  <Textarea
                    className={
                      starting
                        ? "field-sizing-content min-h-17 max-h-64 w-full resize-none rounded-none border-0 bg-transparent! p-0.5 text-base leading-relaxed placeholder:text-[#b9a7cf] focus:outline-none sm:min-h-20"
                        : "min-h-22 w-full resize-y bg-transparent px-2.5 py-2.5 text-sm leading-relaxed sm:min-h-25"
                    }
                    id="studio-prompt"
                    rows={starting ? 2 : 3}
                    placeholder={
                      starting
                        ? "What are you building?"
                        : "Describe what you want to build…"
                    }
                    maxLength={8000}
                    value={prompt}
                    disabled={working || building}
                    onChange={(event) => setPrompt(event.target.value)}
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {!agentEnabled && (
                      <p className="mr-auto text-xs text-amber-300">
                        Set up a model endpoint to build with AI.
                      </p>
                    )}
                    {!starting && !ready && !building && buildButton}
                    <Button
                      type="submit"
                      variant="primary"
                      className="min-h-9 px-4"
                      disabled={!canGenerate}
                    >
                      {starting ? (
                        <>
                          Start building{" "}
                          <ArrowRight size={15} aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} aria-hidden="true" /> Generate and
                          test
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </section>
              {starting && buildButton}

              {/* studio-output */}
              {ready && (
                <section
                  aria-label="Verified project output"
                  className="studio-glass min-w-0 border border-[#b990ed]/20 rounded-xl"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#302739] p-2.5">
                    <nav
                      aria-label="Workspace views"
                      className="studio-tabs flex flex-wrap items-center gap-1.5"
                    >
                      {tabs.map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          className="flex items-center gap-1.25 px-2.25 py-1.75 text-[13px] rounded-md text-[#b8a8ca] cursor-pointer"
                          aria-pressed={tab === id}
                          onClick={() => setTab(id)}
                        >
                          <Icon size={15} aria-hidden="true" /> {label}
                        </button>
                      ))}
                    </nav>
                    <div className="flex flex-wrap gap-2">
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
                        <Play size={14} aria-hidden="true" /> Build &amp; test
                      </Button>
                    </div>
                  </div>

                  {tab === "code" && (
                    <>
                      {/* studio-file-bar */}
                      <div className="flex items-center gap-1.5 px-3.25 py-2.25 border-b border-[#302739]">
                        <FileCode2 size={16} />
                        <select
                          className="text-[#eee5f9] font-mono text-[13px] border-0"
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
                        className="w-full min-h-102.5 p-3.5 rounded-b-xl text-[#e8d9ff] font-mono text-[13px] leading-[1.55]"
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
                          Build your project to see the preview here.
                        </p>
                      </div>
                    ))}
                  {tab === "code" && project.wasm_hash && !changed && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#b990ed]/20 p-3.5">
                      <div className="min-w-0 max-w-full">
                        <h2 className="text-[13px] font-semibold">
                          Verified Wasm
                        </h2>
                        <p
                          className="truncate font-mono text-xs text-neutral-400"
                          title={project.wasm_hash}
                        >
                          {project.wasm_hash}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild>
                          <a
                            href={`/studio-api/projects/${project.id}/wasm`}
                            download="contract.wasm"
                          >
                            <Download size={14} aria-hidden="true" /> Download
                          </a>
                        </Button>
                        <Button
                          aria-expanded={showDeploy}
                          onClick={() => setShowDeploy((open) => !open)}
                        >
                          Deployment options
                        </Button>
                      </div>
                    </div>
                  )}

                  {tab === "code" &&
                    showDeploy &&
                    project.wasm_hash &&
                    !changed && (
                      <ContractDeployment
                        key={project.id + project.wasm_hash}
                        projectId={project.id}
                        artifactHash={project.wasm_hash}
                      />
                    )}
                </section>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
