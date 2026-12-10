export async function verifiedArtifact(projectId: string, hash: string) {
  const response = await fetch(`/studio-api/projects/${projectId}/artifact`, { cache: "no-store" });
  if (!response.ok) throw new Error("Build and test this project before deploying.");
  const bytes = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)))
    .map((byte) => byte.toString(16).padStart(2, "0")).join("");
  if (digest !== hash) throw new Error("The build changed. Reopen deployment options to review the latest artifact.");
  return bytes;
}
