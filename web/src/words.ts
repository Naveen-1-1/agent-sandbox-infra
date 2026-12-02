// How the UI talks about a sandbox: one sleep/wake vocabulary and plain
// sentences in place of the controller's terms.

import type { Deps, PolicyRef, Workspace } from "./api.ts";
import { asleep } from "./fleet.ts";
import { secs } from "./timeline.ts";

export const product = "Agent Sandbox Infrastructure";

// phaseLabel names a phase in the sleep/wake vocabulary.
export function phaseLabel(phase: string): string {
  switch (phase) {
    case "Running":
      return "Awake";
    case "Suspending":
    case "TearingDown":
      return "Falling asleep";
    case "Suspended":
      return "Asleep";
    case "Waking":
      return "Waking";
    case "Provisioning":
    case "":
      return "Starting";
    default:
      return phase;
  }
}

// statusText says in one sentence what the sandbox is doing.
export function statusText(ws: Workspace, now: number): string {
  switch (ws.phase) {
    case "Running": {
      const until = ws.sleep?.suspendAt ? Date.parse(ws.sleep.suspendAt) - now : undefined;
      return until !== undefined && until > 0 ? `Awake. Falls asleep in ${secs(until)}.` : "Awake and ready for the agent.";
    }
    case "Suspending":
      return "Saving its files to S3…";
    case "TearingDown":
      return "Saved to S3. Removing its pod and disk…";
    case "Suspended":
      return "Asleep in S3. The next request wakes it.";
    case "Waking":
      return "Waking: restoring its files from S3…";
    case "Provisioning":
    case "":
      return "Starting: cloning the repository and creating its pod and disk…";
    case "Deleting":
      return "Deleting it and its saved state…";
    case "Failed":
      return "It couldn't start.";
    default:
      return ws.message ?? "";
  }
}

// nextSleep says when the sandbox goes to sleep, or why it doesn't.
export function nextSleep(ws: Workspace, now: number): string {
  if (asleep(ws)) return "Asleep now";
  if (ws.phase !== "Running") return "—";
  const until = ws.sleep?.suspendAt ? Date.parse(ws.sleep.suspendAt) - now : undefined;
  if (until !== undefined && until > 0) return `In ${secs(until)}`;
  switch (ws.sleep?.reason) {
    case "CommandRunning":
      return "Not while a command runs";
    case "StreamOpen":
      return "Not while a connection is open";
    case "RequestsHeld":
      return "Not while requests wait";
    case "Never":
      return "Never on its own";
    case "Idle":
    case "TurnEnded":
      return "Now";
    default:
      return "Not scheduled";
  }
}

// policyText says what a sleep policy does in a sentence.
export function policyText(p: PolicyRef | undefined): string {
  if (!p) return "The cluster's policy (see Settings)";
  if (p.name === "never") return "Never on its own";
  if (p.name !== "fixed") return p.name;
  const idle = p.params?.idleTimeout;
  const turn = p.params?.afterTurnEnded;
  const parts = [idle && `${duration(idle)} after the last activity`, turn && turn !== "0" && `${duration(turn)} after the agent's turn`];
  const said = parts.filter(Boolean).join(", or ");
  return said ? `${said[0].toUpperCase()}${said.slice(1)}` : "After a fixed idle time";
}

// duration turns a Go duration like "10m" or "1m30s" into words.
export function duration(d: string): string {
  const unit: Record<string, [string, string]> = { h: ["hour", "hours"], m: ["min", "min"], s: ["s", "s"], ms: ["ms", "ms"] };
  const parts = [...d.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)];
  if (parts.length === 0) return d;
  return parts
    .map(([, n, u]) => {
      const [one, many] = unit[u];
      return `${n} ${Number(n) === 1 ? one : many}`;
    })
    .join(" ");
}

// depsText says where the sandbox's packages stand.
export function depsText(ws: Workspace, remembered?: string): string {
  const d: Deps | undefined = ws.deps;
  const profile = d?.profile || remembered;
  const what = profile ? packages(profile) : "";
  if (asleep(ws)) return what ? `${what}: restored when it wakes` : "None detected";
  if (ws.phase === "Waking" || ws.phase === "Provisioning") return what ? `${what}: restored after it starts` : "Checked once it's up";
  if (!d?.profile) return "None detected";
  if (d.pending) return `${what}: restoring…`;
  if (!d.ready) return `${what}: failed${d.message ? `: ${d.message}` : ""}`;
  switch (d.source) {
    case "Cache":
      return `${what}: restored from the shared cache`;
    case "Install":
      return `${what}: installed`;
    case "Present":
      return `${what}: already on disk`;
    default:
      return `${what}: ready`;
  }
}

function packages(profile: string): string {
  return profile === "npm" ? "npm packages" : profile === "pip" || profile === "uv" ? "Python packages" : profile;
}

export function imageSourceText(source: string | undefined): string {
  if (!source) return "";
  if (/devcontainer/i.test(source)) return "from devcontainer.json";
  if (source === "Spec") return "chosen when it was created";
  return source;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / 1024 / 1024).toFixed(1)} MiB`;
}

// repoName is a repository URL's last path part, without ".git".
export function repoName(url: string): string {
  const path = url.replace(/[?#].*$/, "").replace(/\/+$/, "");
  return path.slice(path.lastIndexOf("/") + 1).replace(/\.git$/, "") || url;
}

// sandboxName makes a Kubernetes name from a repository URL, with a short
// random suffix so the same repository can have several sandboxes.
export function sandboxName(url: string, rand: () => number = Math.random): string {
  const base =
    repoName(url)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/, "") || "sandbox";
  const suffix = Math.floor(rand() * 0x10000)
    .toString(16)
    .padStart(4, "0");
  return `${/^[a-z]/.test(base) ? base : `s-${base}`}-${suffix}`;
}

// listLine is the second line of a sandbox in the list.
export function listLine(ws: Workspace, now: number): string {
  const repo = repoName(ws.repoURL);
  switch (ws.phase) {
    case "Running": {
      const until = ws.sleep?.suspendAt ? Date.parse(ws.sleep.suspendAt) - now : undefined;
      return until !== undefined && until > 0 ? `${repo} · sleeps in ${secs(until)}` : repo;
    }
    case "Suspended":
      return ws.lastSnapshot ? `${repo} · ${bytes(ws.lastSnapshot.bytes)} in S3` : repo;
    case "Failed":
      return `${repo} · couldn't start`;
    default:
      return repo;
  }
}
