import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { errorText, key, type Api, type CreateRequest, type Workspace } from "../api.ts";
import { Phase } from "../components/Phase.tsx";
import { demoPolicy, playReply, type ReplyOptions } from "../demo.ts";
import { asleep, sorted, type Fleet } from "../fleet.ts";
import { useNow, useTitle } from "../hooks.ts";
import type { Reply } from "../timeline.ts";
import { listLine, repoName, sandboxName } from "../words.ts";
import { Sandbox, type Comparison } from "./Sandbox.tsx";

const keepReplies = 4;
const searchFrom = 6; // show the search box from this many sandboxes
let nextReply = 0;

// Samples to start from: the test repository on a kind cluster, and a small
// public one for a cluster that can't reach it.
export const samples: { label: string; note: string; req: Omit<CreateRequest, "policy"> }[] = [
  { label: "hello-node", note: "test repo, on kind", req: { repoURL: "http://sbx-fixtures.sbx-system.svc/hello-node.git" } },
  {
    label: "pluggy",
    note: "small Python library, on GitHub",
    req: { repoURL: "https://github.com/pytest-dev/pluggy.git", image: "mcr.microsoft.com/devcontainers/python:3.12" },
  },
];

const wide = () => typeof matchMedia === "function" && matchMedia("(min-width: 861px)").matches;

// Sandboxes is the list of sandboxes and the selected one. On a phone the
// list and a sandbox are separate screens.
export function Sandboxes({
  api,
  fleet,
  offline,
  selected,
  select,
}: {
  api: Api;
  fleet: Fleet;
  offline: boolean;
  selected?: string;
  select: (key?: string, replace?: boolean) => void;
}) {
  const list = sorted(fleet);
  const ws = selected ? fleet.items[selected] : undefined;
  useTitle(ws ? ws.name : "Sandboxes");

  // The latest workspaces, for flows that wait on a state change.
  const items = useRef(fleet.items);
  items.current = fleet.items;
  const until = useCallback(async (k: string, ok: (w: Workspace) => boolean, ms = 180_000) => {
    const end = Date.now() + ms;
    for (;;) {
      const w = items.current[k];
      if (w && ok(w)) return w;
      if (!w) throw new Error("the sandbox is gone");
      if (Date.now() > end) throw new Error("it took too long; try again");
      await new Promise((r) => setTimeout(r, 250));
    }
  }, []);

  // Replies live here so they survive switching between sandboxes.
  const [replies, setReplies] = useState<Record<string, Reply[]>>({});
  const reply = useCallback(
    (w: Workspace, o: Omit<ReplyOptions, "id">) => {
      const k = key(w);
      return playReply(api, w, { ...o, id: ++nextReply }, (r) =>
        setReplies((all) => {
          const l = all[k] ?? [];
          const i = l.findIndex((x) => x.id === r.id);
          const next = i < 0 ? [r, ...l].slice(0, keepReplies) : l.map((x) => (x.id === r.id ? r : x));
          return { ...all, [k]: next };
        }),
      );
    },
    [api],
  );
  const clear = (k: string) => setReplies((all) => ({ ...all, [k]: [] }));

  // The comparison: the same message without a hint, then with one, each
  // against a sleeping sandbox.
  const [comparing, setComparing] = useState<Record<string, Comparison>>({});
  const compare = useCallback(
    async (w: Workspace, o: { thinkingMs: number; command: string }) => {
      const k = key(w);
      const step = (c: Comparison | undefined) => setComparing((all) => ({ ...all, [k]: c ?? { step: "" } }));
      const sleep = async () => {
        let cur = items.current[k];
        if (cur && !asleep(cur)) {
          step({ step: "Putting it to sleep…" });
          if (cur.phase !== "Running") cur = await until(k, (x) => x.phase === "Running");
          await api.suspend(cur.namespace, cur.name);
        }
        return until(k, (x) => x.phase === "Suspended");
      };
      try {
        clear(k);
        let cur = await sleep();
        step({ step: "Sending a message without a hint…" });
        await reply(cur, { ...o, hinted: false });
        cur = await sleep();
        step({ step: "Sending the same message with a wake-hint…" });
        await reply(cur, { ...o, hinted: true });
        step(undefined);
      } catch (err) {
        step({ step: "", error: `The comparison stopped: ${errorText(err)}` });
      }
    },
    [api, reply, until],
  );

  // A sleeping sandbox has no disk, so no dependency status: remember the
  // profile it had for the demo's default command.
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  useEffect(() => {
    setProfiles((known) => {
      let next = known;
      for (const [k, w] of Object.entries(fleet.items)) {
        const p = w.deps?.profile;
        if (p && known[k] !== p) next = { ...next, [k]: p };
      }
      return next;
    });
  }, [fleet.items]);

  // On a wide screen, open the newest sandbox rather than an empty page.
  const first = list[0] ? key(list[0]) : undefined;
  useEffect(() => {
    if (!selected && first && fleet.live && wide()) select(first, true);
  }, [selected, first, fleet.live, select]);

  // Keep the selected sandbox in view in a long list.
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    listRef.current?.querySelector(".ws-item.on")?.scrollIntoView?.({ block: "nearest" });
  }, [selected, list.length]);

  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? list.filter((w) => w.name.includes(q) || repoName(w.repoURL).toLowerCase().includes(q)) : list;
  const now = useNow(list.some((w) => !!w.sleep?.suspendAt), 1000);

  return (
    <div className={`split${selected ? " has-selection" : ""}${list.length ? " has-list" : ""}`}>
      <aside className="side panel" aria-label="Sandboxes">
        <header className="side-head">
          <h2>Sandboxes</h2>
          <button type="button" className="primary" onClick={() => setCreating(true)} disabled={offline}>
            + New sandbox
          </button>
        </header>
        {list.length >= searchFrom && (
          <input
            type="search"
            className="search"
            placeholder={`Search ${list.length} sandboxes`}
            aria-label="Search sandboxes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        {list.length === 0 ? (
          <p className="muted">{fleet.live ? "None yet." : "Loading…"}</p>
        ) : shown.length === 0 ? (
          <p className="muted">Nothing matches “{query}”.</p>
        ) : (
          <ul className="ws-list" ref={listRef}>
            {shown.map((w) => (
              <li key={key(w)}>
                <button
                  type="button"
                  className={`ws-item${key(w) === selected ? " on" : ""}`}
                  aria-current={key(w) === selected ? "true" : undefined}
                  onClick={() => select(key(w))}
                >
                  <span className="ws-name">{w.name}</span>
                  <Phase phase={w.phase} />
                  <span className="ws-meta muted">{listLine(w, now)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
      <main className="main">
        {ws ? (
          <Sandbox
            key={key(ws)}
            api={api}
            ws={ws}
            offline={offline}
            profile={ws.deps?.profile || profiles[key(ws)]}
            replies={replies[key(ws)] ?? []}
            comparison={comparing[key(ws)]}
            onReply={(o) => void reply(ws, o)}
            onCompare={(o) => void compare(ws, o)}
            onClear={() => clear(key(ws))}
            onBack={() => select(undefined)}
            onDeleted={() => select(undefined)}
          />
        ) : selected && fleet.live ? (
          <section className="panel empty">
            <h2>That sandbox is gone</h2>
            <p className="muted">It was deleted. Pick another one, or create a new sandbox.</p>
          </section>
        ) : selected ? (
          <section className="panel empty">
            <p className="muted">Loading…</p>
          </section>
        ) : (
          <Welcome onCreate={() => setCreating(true)} disabled={offline} />
        )}
      </main>
      {creating && (
        <CreateDialog
          api={api}
          onClose={() => setCreating(false)}
          onCreated={(w) => {
            setCreating(false);
            select(key(w));
          }}
        />
      )}
    </div>
  );
}

function Welcome({ onCreate, disabled }: { onCreate: () => void; disabled: boolean }) {
  return (
    <section className="panel welcome">
      <h2>Sleep cheap, wake invisibly</h2>
      <p className="muted">
        An agent's sandbox sits idle most of a session. Here it sleeps in S3, with its pod and disk deleted, and wakes
        while the LLM is still thinking, so the agent doesn't wait.
      </p>
      <ol className="steps-intro">
        <li>
          <strong>Create a sandbox</strong>
          <span className="muted">from any git repository, or a sample.</span>
        </li>
        <li>
          <strong>Let it fall asleep</strong>
          <span className="muted">Its changes go to S3 as a small git bundle.</span>
        </li>
        <li>
          <strong>Send it a message</strong>
          <span className="muted">See how long the agent waits, with and without a wake-hint.</span>
        </li>
      </ol>
      <div>
        <button type="button" className="primary big" onClick={onCreate} disabled={disabled}>
          Create your first sandbox
        </button>
      </div>
    </section>
  );
}

function CreateDialog({ api, onClose, onCreated }: { api: Api; onClose: () => void; onCreated: (w: Workspace) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [repoURL, setRepoURL] = useState("");
  const [image, setImage] = useState("");
  const [ref, setRef] = useState("");
  const [name, setName] = useState("");
  const [demo, setDemo] = useState(true);
  const [afterTurn, setAfterTurn] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [suggested, setSuggested] = useState("");

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
  }, []);
  useEffect(() => {
    setSuggested(repoURL.trim() ? sandboxName(repoURL.trim()) : "");
  }, [repoURL]);

  const create = async (req: Omit<CreateRequest, "policy">) => {
    setBusy(true);
    setError(undefined);
    try {
      const resp = await api.create({
        ...req,
        name: req.name || sandboxName(req.repoURL),
        policy: demo ? demoPolicy(afterTurn) : undefined,
      });
      onCreated(resp.workspace);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void create({
      repoURL: repoURL.trim(),
      ref: ref.trim() || undefined,
      image: image.trim() || undefined,
      name: name.trim() || suggested || undefined,
    });
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="create-title" onClose={onClose} onCancel={onClose}>
      <form className="create" onSubmit={submit}>
        <header className="dialog-head">
          <h2 id="create-title">New sandbox</h2>
          <button type="button" className="quiet icon" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <label className="check">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
          <span>
            Fall asleep{" "}
            <input
              type="number"
              min={1}
              max={600}
              className="tiny"
              aria-label="seconds after the agent's turn"
              value={afterTurn}
              disabled={!demo}
              onChange={(e) => setAfterTurn(Math.max(1, Number(e.target.value) || 1))}
            />{" "}
            s after the agent's turn, for the demo
            <span className="muted block">Off: it follows the cluster's sleep policy in Settings.</span>
          </span>
        </label>
        <div className="samples">
          <span className="muted">Start from a sample</span>
          {samples.map((s) => (
            <button key={s.label} type="button" className="chip" disabled={busy} onClick={() => void create(s.req)} title={s.req.repoURL}>
              <strong>{s.label}</strong> <span className="muted">{s.note}</span>
            </button>
          ))}
        </div>
        <div className="or muted">or use your own</div>
        <label>
          Git repository
          <input
            type="url"
            required
            autoFocus
            placeholder="https://github.com/owner/repo.git"
            value={repoURL}
            onChange={(e) => setRepoURL(e.target.value)}
          />
        </label>
        <details className="advanced">
          <summary>Advanced</summary>
          <div className="advanced-body">
            <label>
              Name
              <input placeholder={suggested || "from the repository"} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="row">
              <label>
                Branch, tag or commit
                <input placeholder="the default branch" value={ref} onChange={(e) => setRef(e.target.value)} />
              </label>
              <label>
                Container image
                <input placeholder="from devcontainer.json" value={image} onChange={(e) => setImage(e.target.value)} />
              </label>
            </div>
          </div>
        </details>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer className="dialog-foot">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Creating…" : "Create sandbox"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
