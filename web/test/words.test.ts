import { describe, expect, it } from "vitest";

import { depsText, duration, listLine, nextSleep, phaseLabel, policyText, repoName, sandboxName, statusText } from "../src/words.ts";
import { at, start, workspace } from "./fixtures.ts";

describe("words", () => {
  it("uses one sleep/wake vocabulary", () => {
    expect(phaseLabel("Running")).toBe("Awake");
    expect(phaseLabel("Suspending")).toBe("Falling asleep");
    expect(phaseLabel("TearingDown")).toBe("Falling asleep");
    expect(phaseLabel("Suspended")).toBe("Asleep");
    expect(phaseLabel("Provisioning")).toBe("Starting");
    expect(phaseLabel("Failed")).toBe("Failed");
  });

  it("names a sandbox after its repository", () => {
    expect(repoName("https://github.com/pytest-dev/pluggy.git")).toBe("pluggy");
    expect(repoName("http://host/x/hello-node.git/")).toBe("hello-node");
    expect(sandboxName("https://github.com/o/My_Repo.git", () => 0.5)).toBe("my-repo-8000");
    expect(sandboxName("https://github.com/o/2048.git", () => 0)).toBe("s-2048-0000");
    expect(sandboxName("https://github.com/o/" + "a".repeat(80), () => 0).length).toBeLessThanOrEqual(63);
  });

  it("says what a policy does", () => {
    expect(policyText(undefined)).toMatch(/cluster's policy/);
    expect(policyText({ name: "never" })).toBe("Never on its own");
    expect(policyText({ name: "fixed", params: { idleTimeout: "10m", afterTurnEnded: "5s" } })).toBe(
      "10 min after the last activity, or 5 s after the agent's turn",
    );
    expect(duration("1h30m")).toBe("1 hour 30 min");
  });

  it("counts down to the next sleep", () => {
    const ws = workspace({ sleep: { reason: "Active", suspendAt: at(90_000) } });
    expect(nextSleep(ws, start)).toBe("In 1m30s");
    expect(statusText(ws, start)).toBe("Awake. Falls asleep in 1m30s.");
    expect(nextSleep(workspace({ sleep: { reason: "CommandRunning" } }), start)).toBe("Not while a command runs");
    expect(nextSleep(workspace({ phase: "Suspended" }), start)).toBe("Asleep now");
  });

  it("says where the packages stand in each phase", () => {
    expect(depsText(workspace({ phase: "Suspended" }), "npm")).toBe("npm packages: restored when it wakes");
    expect(depsText(workspace({ phase: "Waking" }), "npm")).toBe("npm packages: restored after it starts");
    expect(depsText(workspace({ deps: { profile: "npm", source: "Cache", pending: false, ready: true } }))).toBe(
      "npm packages: restored from the shared cache",
    );
    expect(depsText(workspace())).toBe("None detected");
  });

  it("sums a sandbox up in the list", () => {
    expect(listLine(workspace({ phase: "Suspended", lastSnapshot: { seq: 2, bytes: 391 } }), start)).toBe("repo · 391 B in S3");
    expect(listLine(workspace({ phase: "Failed" }), start)).toBe("repo · couldn't start");
  });
});
