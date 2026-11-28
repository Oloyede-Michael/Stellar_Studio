"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, Box, Code2, Download, FileCode2, FolderOpen, Play, Plus, Sparkles, Terminal } from "lucide-react";
import { StudioHeader } from "@/components/StudioHeader";
import { StudioToolsMenu } from "@/components/StudioToolsMenu";
import { ContractDeployment } from "@/components/ContractDeployment";
import { loadWorkspace, PREVIEW_HEADER, workspaceRequest, type Project, type ProjectSummary } from "@/services/workspace";
import "./workspace.css";

const labels = { draft: "Draft", running: "Building", passed: "Passed", failed: "Failed" };
const tabs = [
  { id: "preview", label: "Preview", icon: Box },
  { id: "code", label: "Source", icon: Code2 },
  { id: "logs", label: "Build log", icon: Terminal },
] as const;
type Tab = typeof tabs[number]["id"];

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
  const changed = project !== null && Object.keys(source).some((path) => source[path] !== project.source[path]);

  function receive(next: Project) {
    setProject(next);
    setSource(next.source);
    setProjects((items) => {
      const summary = { id: next.id, name: next.name, status: next.status, updated_at: next.updated_at };
      const known = items.some((item) => item.id === next.id);
      return known ? items.map((item) => item.id === next.id ? summary : item) : [summary, ...items];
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
          const next = await workspaceRequest<Project>(`/projects/${workspace.projects[0].id}`);
          if (active) receive(next);
        } else setNewProject(true);
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : "Workspace could not be loaded.");
      } finally {
        if (active) setWorking(false);
      }
    }
    void initialize();
    return () => { active = false; };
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
        setError(failure instanceof Error ? failure.message : "Build status is unavailable.");
        timer = setTimeout(poll, 5000);
      }
    }
    timer = setTimeout(poll, 1500);
    return () => { active = false; clearTimeout(timer); };
  }, [building, projectId]);

  async function perform(task: () => Promise<void>) {
    setWorking(true);
    setError("");
    try { await task(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "The request failed."); }
    finally { setWorking(false); }
  }

  function select(id: string) {
    if (changed && !window.confirm("Switch projects and discard unsaved edits?")) return;
    void perform(async () => {
      receive(await workspaceRequest<Project>(`/projects/${id}`));
      setTab("preview");
      setPrompt("");
      setShowDeploy(false);
    });
  }

  function create(event: FormEvent) {
    event.preventDefault();
    if (changed && !window.confirm("Open the new project and discard unsaved edits?")) return;
    void perform(async () => {
      const created = await workspaceRequest<{ id: string }>("/projects", "POST", { name });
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
      else await workspaceRequest(`${path}/build`, "POST", { source, prompt: action === "agent" ? prompt.trim() : "" });
      receive(await workspaceRequest<Project>(path));
      if (action !== "save") {
        setShowDeploy(false);
        setTab("logs");
      }
    });
  }

  return (
    <div className="studio-shell">
      <StudioHeader />

      <div className="studio-grid">
        <aside className="studio-sidebar">
          <div className="flex items-center justify-between gap-3">
            <h2>Projects</h2>
            <button className="studio-icon" aria-label="New project" disabled={working || building} onClick={() => setNewProject((open) => !open)}><Plus size={17} /></button>
          </div>
          {newProject && <form className="grid gap-2 py-2" onSubmit={create}>
            <label className="text-xs text-neutral-300" htmlFor="project-name">Project name</label>
            <input className="studio-input w-full" id="project-name" required maxLength={80} placeholder="My Stellar app" value={name} onChange={(event) => setName(event.target.value)} />
            <button className="studio-button studio-primary" disabled={working || building}>Create project</button>
          </form>}
          <nav aria-label="Saved projects" className="grid gap-1 py-2">
            {projects.map((item) => <button key={item.id} className="studio-project" aria-current={project?.id === item.id ? "page" : undefined}
              disabled={working || building} onClick={() => select(item.id)}>
              <FolderOpen size={16} /><span className="truncate">{item.name}</span>
            </button>)}
          </nav>
          <StudioToolsMenu allow={() => !changed || window.confirm("Leave the project with unsaved changes?")} />
          <a className="studio-reference" href="https://developers.stellar.org/" target="_blank" rel="noreferrer">Stellar documentation <ArrowUpRight size={13} /></a>
        </aside>

        <main className="studio-main">
          {error && <div className="studio-alert" role="alert">{error}</div>}
          {!project ? <div className="studio-empty">
            <Box size={29} /><h1>Your workspace</h1>
            <p>{working ? "Loading your saved projects…" : "Create a project to build a contract and preview its interface."}</p>
          </div> : <>
            <div className="studio-heading">
              <div><h1>{project.name}</h1><p>Source, contract tests and browser preview</p></div>
              <span className="studio-status" data-state={project.status} role="status">{labels[project.status]}</span>
            </div>
            <div className="studio-content">
              <section className="studio-controls">
                <form onSubmit={(event) => { event.preventDefault(); update("agent"); }}>
                  <label htmlFor="studio-prompt"><Sparkles size={16} /> Build with AI</label>
                  <textarea className="studio-input w-full" id="studio-prompt" rows={4} placeholder="Describe a contract and the interface you want…"
                    maxLength={8000} value={prompt} disabled={working || building} onChange={(event) => setPrompt(event.target.value)} />
                  {!agentEnabled && <p className="text-xs text-amber-300">Set up a model endpoint to build with AI.</p>}
                  <button className="studio-button studio-primary" disabled={working || building || !agentEnabled || !prompt.trim()}>Generate and test</button>
                </form>
                <div className="studio-actions">
                  <button className="studio-button" disabled={working || building || !changed} onClick={() => update("save")}>Save changes</button>
                  <button className="studio-button" disabled={working || building} onClick={() => update("build")}><Play size={14} /> Build &amp; test</button>
                </div>
                {project.summary && <p className="whitespace-pre-wrap text-sm text-neutral-300">{project.summary}</p>}
                {project.wasm_hash && !changed && <div className="studio-artifact">
                  <h2>Verified Wasm</h2>
                  <p className="truncate font-mono text-xs text-neutral-400" title={project.wasm_hash}>{project.wasm_hash}</p>
                  <a className="studio-button" href={`/studio-api/projects/${project.id}/wasm`} download="contract.wasm"><Download size={14} /> Download</a>
                  <button className="studio-button" aria-expanded={showDeploy} onClick={() => setShowDeploy((open) => !open)}>Deployment options</button>
                </div>}
              </section>
              <section className="studio-output">
                <nav aria-label="Workspace views" className="studio-tabs">
                  {tabs.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><Icon size={15} /> {label}</button>)}
                </nav>
                {tab === "code" && <>
                  <div className="studio-file-bar"><FileCode2 size={16} />
                    <select aria-label="Workspace file" value={file} onChange={(event) => setFile(event.target.value)}>
                      {Object.keys(source).map((path) => <option key={path}>{path}</option>)}
                    </select>
                    {changed && <span className="text-xs text-amber-300">Unsaved</span>}
                  </div>
                  <textarea className="studio-editor" aria-label={`Edit ${file}`} spellCheck={false} value={source[file] ?? ""}
                    disabled={working || building} onChange={(event) => setSource({ ...source, [file]: event.target.value })} />
                </>}
                {tab === "logs" && <pre className="studio-logs" aria-live="polite">{building ? "The isolated Modal workspace is building your project. Results will appear here." : project.log || "Build the project to see compiler and test output."}</pre>}
                {tab === "preview" && (project.preview ? <>
                  {changed && <p className="studio-preview-note">Showing the last built preview. Build again to see your changes.</p>}
                  <iframe title="Generated application preview" sandbox="allow-scripts" referrerPolicy="no-referrer" className="studio-frame"
                    srcDoc={PREVIEW_HEADER + project.preview} />
                </> : <div className="studio-empty"><Box size={26} /><h2>Application preview</h2>
                  <p>Run a build to preview the project’s HTML, CSS and JavaScript here.</p></div>)}
              </section>
            </div>
            {showDeploy && project.wasm_hash && !changed && <ContractDeployment key={project.id + project.wasm_hash} projectId={project.id} artifactHash={project.wasm_hash} />}
          </>}
        </main>
      </div>
    </div>
  );
}
