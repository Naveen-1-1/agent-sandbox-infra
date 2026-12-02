import { useEffect, useRef, useState, type ReactNode } from "react";

import { errorText, type Api, type Workspace } from "../api.ts";
import { Phase } from "../components/Phase.tsx";
import { TimelineLegend, WakeTimeline } from "../components/WakeTimeline.tsx";
import type { ReplyOptions } from "../demo.ts";
import { asleep } from "../fleet.ts";
import { useNow } from "../hooks.ts";
import { firstCommand, layout, secs, type Reply } from "../timeline.ts";
import { bytes, depsText, imageSourceText, nextSleep, policyText, statusText } from "../words.ts";

export interface Comparison {
  step: string; // what it's doing now; empty when stopped
  error?: string;
}

type Demo = Omit<ReplyOptions, "id">;

// Sandbox is one sandbox: what it's doing, what you can do with it, the
// hidden-wake demo, and its details.
export function Sandbox({
  api,
  ws,
  offline,
  profile,
  replies,
  comparison,
  onReply,
  onCompare,
  onClear,
  onBack,
  onDeleted,
}: {
  api: Api;
  ws: Workspace;
  offline: boolean;
  profile?: string;
  replies: Reply[];
  comparison?: Comparison;
  onReply: (o: Demo) => void;
  onCompare: (o: { thinkingMs: number; command: string }) => void;
  onClear: () => void;
  onBack: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<string>();
  const pending = replies.some((r) => !r.doneAt) || !!comparison?.step;
  const now = useNow(pending || !!ws.sleep?.suspendAt);

  const act = async (label: string, f: () => Promise<unknown>) => {
    setBusy(label);
    setError(undefined);
    try {
      await f();
    } catch (err) {
      setError(`${label} didn't work: ${errorText(err)}`);
    } finally {
      setBusy("");
    }
  };
  const openEditor = () => {
    // Open the tab now, while this is still a click, so it isn't blocked.
    const tab = window.open("about:blank", "_blank");
    void act("Opening the editor", async () => {
      try {
        const { url } = await api.editor(ws.namespace, ws.name);
        if (tab) {
          tab.opener = null;
          tab.location.href = url;
        } else {
          location.assign(url);
        }
      } catch (err) {
        tab?.close();
        throw err;
      }
    });
  };

  const failed = ws.phase === "Failed";
  const deleting = ws.phase === "Deleting";
  return (
    <>
      <section className="panel sandbox">
        <button type="button" className="quiet back" onClick={onBack}>
          ← All sandboxes
        </button>
        <header className="sandbox-head">
          <div className="title">
            <h2>{ws.name}</h2>
            <Phase phase={ws.phase} />
          </div>
          <p className="status">{statusText(ws, now)}</p>
        </header>
        <Lifecycle phase={ws.phase} />
        <Actions
          ws={ws}
          busy={busy}
          offline={offline}
          pending={pending}
          onWake={() => void act("Waking", () => api.wake(ws.namespace, ws.name))}
          onSleep={() => void act("Putting it to sleep", () => api.suspend(ws.namespace, ws.name))}
          onEditor={openEditor}
          onDelete={() =>
            void act("Deleting", async () => {
              await api.remove(ws.namespace, ws.name);
              onDeleted();
            })
          }
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {failed && (
          <div className="callout bad" role="alert">
            <strong>What went wrong:</strong> <code>{ws.message || "the controller gave no reason"}</code>
            <p>
              Check that the repository URL is right and that the cluster can reach it. Then delete this sandbox and
              create it again.
            </p>
          </div>
        )}
      </section>
      {!failed && !deleting && (
        <DemoPanel
          ws={ws}
          profile={profile}
          replies={replies}
          comparison={comparison}
          offline={offline}
          busy={busy}
          now={now}
          onReply={onReply}
          onCompare={onCompare}
          onClear={onClear}
          onEndTurn={() => void act("Ending the turn", () => api.turnEnded(ws.namespace, ws.name))}
        />
      )}
      <Details ws={ws} now={now} profile={profile} />
    </>
  );
}

const cycle = [
  { label: "Awake", phases: ["Running"] },
  { label: "Falling asleep", phases: ["Suspending", "TearingDown"] },
  { label: "Asleep in S3", phases: ["Suspended"] },
  { label: "Waking", phases: ["Waking"] },
];

// Lifecycle shows where the sandbox is in its sleep/wake cycle.
function Lifecycle({ phase }: { phase: string }) {
  const at = cycle.findIndex((c) => c.phases.includes(phase));
  if (at < 0) return null;
  return (
    <ol className="cycle" aria-label="Sleep and wake cycle">
      {cycle.map((c, i) => (
        <li key={c.label} className={i === at ? "on" : ""} aria-current={i === at ? "step" : undefined}>
          {c.label}
        </li>
      ))}
    </ol>
  );
}

function Actions({
  ws,
  busy,
  offline,
  pending,
  onWake,
  onSleep,
  onEditor,
  onDelete,
}: {
  ws: Workspace;
  busy: string;
  offline: boolean;
  pending: boolean;
  onWake: () => void;
  onSleep: () => void;
  onEditor: () => void;
  onDelete: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    addEventListener("mousedown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("mousedown", close);
      removeEventListener("keydown", close);
    };
  }, [menu]);

  const failed = ws.phase === "Failed";
  const deleting = ws.phase === "Deleting";
  const off = offline ? "Paused until the connection is back" : "";
  let primary: ReactNode = null;
  if (ws.phase === "Running") {
    primary = (
      <button type="button" className="primary" onClick={onSleep} disabled={!!busy || pending || offline} title={off || (pending ? "Wait for the demo to finish" : "Save it to S3 and delete its pod and disk")}>
        {busy === "Putting it to sleep" ? "Falling asleep…" : "Sleep now"}
      </button>
    );
  } else if (asleep(ws)) {
    primary = (
      <button type="button" className="primary" onClick={onWake} disabled={!!busy || pending || offline || ws.phase === "TearingDown"} title={off || "Restore it from S3 now"}>
        {busy === "Waking" ? "Waking…" : "Wake"}
      </button>
    );
  } else if (!failed && !deleting) {
    primary = (
      <button type="button" className="primary" disabled title="It's on its way; wait a moment">
        {ws.phase === "Waking" ? "Waking…" : ws.phase === "Suspending" ? "Falling asleep…" : "Starting…"}
      </button>
    );
  }

  if (confirming) {
    return (
      <div className="confirm" role="alertdialog" aria-label="Delete this sandbox?">
        <span>
          Delete <strong>{ws.name}</strong> and its saved state? This can't be undone.
        </span>
        <div className="row">
          <button type="button" onClick={() => setConfirming(false)}>
            Cancel
          </button>
          <button type="button" className="danger-solid" disabled={!!busy || offline} onClick={onDelete}>
            {busy === "Deleting" ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="actions row">
      {primary}
      {!failed && !deleting && (
        <button type="button" onClick={onEditor} disabled={!!busy || offline} title={off || (asleep(ws) ? "Opening it wakes the sandbox" : "VS Code in the browser")}>
          {asleep(ws) ? "Open editor (wakes it)" : "Open editor"}
        </button>
      )}
      {failed ? (
        <button type="button" className="danger" onClick={() => setConfirming(true)} disabled={offline}>
          Delete sandbox
        </button>
      ) : (
        !deleting && (
          <div className="menu" ref={menuRef}>
            <button type="button" className="icon" aria-label="More actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              ⋯
            </button>
            {menu && (
              <div className="menu-list" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="danger"
                  disabled={offline}
                  onClick={() => {
                    setMenu(false);
                    setConfirming(true);
                  }}
                >
                  Delete sandbox…
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

function DemoPanel({
  ws,
  profile,
  replies,
  comparison,
  offline,
  busy,
  now,
  onReply,
  onCompare,
  onClear,
  onEndTurn,
}: {
  ws: Workspace;
  profile?: string;
  replies: Reply[];
  comparison?: Comparison;
  offline: boolean;
  busy: string;
  now: number;
  onReply: (o: Demo) => void;
  onCompare: (o: { thinkingMs: number; command: string }) => void;
  onClear: () => void;
  onEndTurn: () => void;
}) {
  const [thinking, setThinking] = useState(10);
  const [command, setCommand] = useState(firstCommand(profile));
  const [edited, setEdited] = useState(false);
  const running = !!comparison?.step;
  const pending = replies.some((r) => !r.doneAt) || running;
  useEffect(() => {
    if (!edited && !pending) setCommand(firstCommand(profile));
  }, [profile, edited, pending]);
  // The controller takes a moment to act on an ended turn: say so meanwhile.
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    if (ws.phase !== "Running") setEnded(false);
  }, [ws.phase]);
  const isAsleep = ws.phase === "Suspended";
  const falling = ws.phase === "Suspending" || ws.phase === "TearingDown";
  const until = ws.sleep?.suspendAt ? Date.parse(ws.sleep.suspendAt) - now : undefined;
  const shared = Math.max(0, ...replies.map((r) => Math.max(layout(r, ws, now).end, r.thinkingMs)));
  const opts = { thinkingMs: thinking * 1000, command: command.trim() || firstCommand(profile) };
  const send = (hinted: boolean) => onReply({ ...opts, hinted });
  const blocked = offline ? "Paused until the connection is back" : running ? "The comparison is running" : "";

  // Step 1 is done once it's on its way to sleep; step 2 once it's asleep.
  const step1 = isAsleep || falling ? "done" : ws.phase === "Running" ? "now" : "";
  const step2 = isAsleep ? "done" : falling ? "now" : "";
  const step3 = isAsleep && !pending && !offline ? "now" : "";
  const turnNote =
    ws.phase !== "Running"
      ? undefined
      : until !== undefined && until > 0 && ws.sleep?.reason === "TurnEnded"
        ? `Turn ended. Falls asleep in ${secs(until)}.`
        : ended
          ? "Turn ended. It falls asleep when its policy says so."
          : undefined;

  return (
    <section className="panel demo" aria-labelledby="demo-title">
      <header className="panel-head">
        <h2 id="demo-title">Hidden wake</h2>
        <p className="muted">
          When a user replies, the agent's sandbox may be asleep. Compare how long the agent waits for it with and
          without a wake-hint, which starts the wake while the LLM is still thinking.
        </p>
      </header>

      <div className="agent-setup">
        <span className="muted">Simulated agent:</span>
        <label>
          LLM thinks for
          <input
            type="number"
            min={0}
            max={120}
            className="tiny"
            value={thinking}
            onChange={(e) => setThinking(Math.max(0, Number(e.target.value) || 0))}
          />
          s, then runs
        </label>
        <input
          className="cmd"
          aria-label="The agent's first command"
          value={command}
          onChange={(e) => {
            setCommand(e.target.value);
            setEdited(true);
          }}
        />
      </div>

      <div className="compare">
        <button type="button" className="primary" disabled={pending || offline || !!busy} onClick={() => onCompare(opts)} title={blocked || "Runs both cases, one after the other"}>
          {running ? "Comparing…" : "Run the comparison"}
        </button>
        <span className="muted">
          {running ? comparison.step : "Sleeps it, sends a message without a hint, then the same one with a hint."}
        </span>
      </div>
      {comparison?.error && (
        <p className="error" role="alert">
          {comparison.error}
        </p>
      )}

      <div className="or muted">or step through it yourself</div>
      <ol className="steps">
        <li className={step1}>
          <span className="n">1</span>
          <div>
            <strong>End the agent's turn</strong>
            <span className="muted">{turnNote ?? (step1 === "done" ? "Done." : "The agent is done until the user replies.")}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setEnded(true);
              onEndTurn();
            }}
            disabled={ws.phase !== "Running" || pending || offline || !!busy || ended} title={blocked || (ws.phase !== "Running" ? "Only an awake sandbox has a turn to end" : "")}>
            End turn
          </button>
        </li>
        <li className={step2}>
          <span className="n">2</span>
          <div>
            <strong>Let it fall asleep</strong>
            <span className="muted">
              {isAsleep ? "Asleep in S3. ✓" : falling ? "Saving to S3…" : "Its changes go to S3, then its pod and disk are deleted."}
            </span>
          </div>
        </li>
        <li className={step3}>
          <span className="n">3</span>
          <div>
            <strong>The user sends a message</strong>
            <span className="muted">{isAsleep ? "Pick how the harness handles it." : "Unlocks once it's asleep."}</span>
          </div>
          <div className="row">
            <button type="button" className={step3 ? "primary" : ""} onClick={() => send(true)} disabled={!isAsleep || pending || offline} title={blocked || (!isAsleep ? "Wait until it's asleep" : "")}>
              With a wake-hint
            </button>
            <button type="button" onClick={() => send(false)} disabled={!isAsleep || pending || offline} title={blocked || (!isAsleep ? "Wait until it's asleep" : "")}>
              Without a hint
            </button>
          </div>
        </li>
      </ol>

      {replies.length > 0 && (
        <div className="results">
          <header className="results-head">
            <h3>Results</h3>
            <button type="button" className="quiet" onClick={onClear} disabled={pending}>
              Clear
            </button>
          </header>
          <Headline replies={replies} ws={ws} now={now} />
          {replies.map((r) => (
            <div key={r.id} className="reply">
              <WakeTimeline reply={r} live={ws} now={now} minEnd={shared} />
              <Output reply={r} />
            </div>
          ))}
          <TimelineLegend />
        </div>
      )}
    </section>
  );
}

// Headline compares the latest finished wake with a hint and without one.
function Headline({ replies, ws, now }: { replies: Reply[]; ws: Workspace; now: number }) {
  const latest = (hinted: boolean) =>
    replies
      .filter((r) => r.hinted === hinted && r.result && !r.error)
      .map((r) => layout(r, ws, now))
      .find((l) => l.woke && l.waitedMs !== undefined);
  const without = latest(false);
  const withHint = latest(true);
  if (!without || !withHint) return null;
  const saved = Math.max(0, (without.waitedMs ?? 0) - (withHint.waitedMs ?? 0));
  return (
    <div className="headline" role="status">
      <div className="stat">
        <span className="muted">Without a hint, the agent waited</span>
        <strong>{secs(without.waitedMs ?? 0)}</strong>
      </div>
      <span className="arrow" aria-hidden="true">
        →
      </span>
      <div className="stat good">
        <span className="muted">With a wake-hint</span>
        <strong>{secs(withHint.waitedMs ?? 0)}</strong>
      </div>
      <p className="muted">The hint hid {secs(saved)} of waiting behind the LLM's thinking.</p>
    </div>
  );
}

function Output({ reply: r }: { reply: Reply }) {
  if (r.error) return null;
  const res = r.result;
  if (!res || !(res.stdout || res.stderr || res.exitCode)) return null;
  const failed = res.exitCode !== 0;
  return (
    <details className="output">
      <summary>
        Output of <code>{r.command}</code>{" "}
        {failed ? <span className="badge bad">failed, exit {res.exitCode}</span> : <span className="muted">(exit 0)</span>}
      </summary>
      {res.stderr && <pre className="stderr">{res.stderr.slice(-4000)}</pre>}
      {res.stdout && <pre>{res.stdout.slice(-4000)}</pre>}
    </details>
  );
}

function Details({ ws, now, profile }: { ws: Workspace; now: number; profile?: string }) {
  const rows: [string, ReactNode][] = [
    ["Repository", `${ws.repoURL}${ws.ref ? ` @ ${ws.ref}` : ""}`],
    ["Falls asleep", policyText(ws.policy)],
    ["Next sleep", nextSleep(ws, now)],
    ["Saved state", ws.lastSnapshot ? `${bytes(ws.lastSnapshot.bytes)} in S3` : "Nothing saved yet"],
    ["Packages", depsText(ws, profile)],
  ];
  const tech: [string, ReactNode][] = [
    ["Image", ws.image ? `${ws.image}${ws.imageSource ? ` (${imageSourceText(ws.imageSource)})` : ""}` : "Not chosen yet"],
    ["Epoch", `${ws.epoch}${ws.node ? `, on node ${ws.node}` : ""}`],
    ["Snapshot", ws.lastSnapshot ? `#${ws.lastSnapshot.seq}, ${bytes(ws.lastSnapshot.bytes)}` : "none"],
    ["Sleep verdict", ws.sleep ? `${ws.sleep.reason}${ws.sleep.message ? `: ${ws.sleep.message}` : ""}` : "none yet"],
    ["Policy", ws.policy ? `${ws.policy.name} ${JSON.stringify(ws.policy.params ?? {})}` : "the cluster's"],
    ["Controller", ws.message || "—"],
    ["Namespace", ws.namespace],
  ];
  return (
    <section className="panel" aria-labelledby="details-title">
      <h2 id="details-title">Details</h2>
      <Facts rows={rows} />
      <details className="tech">
        <summary>Technical details</summary>
        <Facts rows={tech} />
      </details>
    </section>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
