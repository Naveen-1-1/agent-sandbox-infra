import { useEffect, useState, type FormEvent } from "react";

import { errorText, type Api, type PolicyParam, type PolicySettings, type PolicySpec } from "../api.ts";
import { useTitle } from "../hooks.ts";

const sources: Record<string, string> = {
  "sbx-policy": "set here",
  "sbx-policy-defaults": "the default",
  "built-in": "built in: no policy is configured",
};

// Plain names for the parameters the policies have.
const labels: Record<string, string> = {
  idleTimeout: "Idle timeout",
  afterTurnEnded: "After the agent's turn",
  blockingCommands: "Commands that keep it awake",
  blockingStreams: "Connections that keep it awake",
};

// The UI's own words for the built-in policies and their parameters, in its
// sleep/wake vocabulary; anything else shows the gateway's help.
const helps: Record<string, string> = {
  fixed: "Falls asleep after a set time without activity, or sooner once the agent ends its turn.",
  never: "Never falls asleep on its own, only when told to.",
  idleTimeout: "Falls asleep after this long without activity.",
  afterTurnEnded: "Falls asleep this soon after the agent ends its turn, if nothing happens meanwhile. 0 turns it off.",
  blockingCommands: "Running commands of these kinds keep it awake: exec, terminal, service.",
  blockingStreams: "Open connections of these kinds keep it awake: exec, editor, app.",
};

export const helpText = (name: string, fallback: string) => helps[name] ?? fallback;

export function paramLabel(name: string): string {
  return labels[name] ?? name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
}

// A Go duration such as 10m, 1m30s or 0.
const durationRe = /^(0|(\d+(\.\d+)?(ns|us|µs|ms|s|m|h))+)$/;

// paramError checks a value before it's sent, for the duration parameters.
export function paramError(p: PolicyParam, value: string): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  const isDuration = durationRe.test(p.default) || /timeout|after/i.test(p.name);
  if (isDuration && !durationRe.test(v)) return "Use a duration like 30s, 10m or 1h30m.";
  return undefined;
}

// formParams keeps the parameters the policy has that were filled in;
// empty ones fall back to their defaults.
export function formParams(spec: PolicySpec | undefined, values: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of spec?.params ?? []) {
    const v = values[p.name]?.trim();
    if (v) out[p.name] = v;
  }
  return out;
}

const same = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys({ ...a, ...b }).every((k) => (a[k] ?? "") === (b[k] ?? ""));

// Settings switches the cluster's sleep policy: the one every sandbox uses
// unless it names its own. The controller picks a change up at once.
export function Settings({ api }: { api: Api }) {
  useTitle("Settings");
  const [current, setCurrent] = useState<PolicySettings>();
  const [name, setName] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string }>();

  const show = (p: PolicySettings) => {
    setCurrent(p);
    setName(p.name);
    setValues(p.params ?? {});
  };
  useEffect(() => {
    api.policy().then(show, (err: unknown) => setStatus({ ok: false, text: errorText(err) }));
  }, [api]);

  if (!current) {
    return (
      <section className="panel settings">
        {status ? <p className="error">{status.text}</p> : <p className="muted">Loading…</p>}
      </section>
    );
  }
  const spec = current.specs.find((s) => s.name === name);
  const errors = Object.fromEntries((spec?.params ?? []).map((p) => [p.name, paramError(p, values[p.name] ?? "")]));
  const invalid = Object.values(errors).some(Boolean);
  const dirty = name !== current.name || !same(formParams(spec, values), current.params ?? {});
  const pick = (n: string) => {
    setName(n);
    setValues(n === current.name ? (current.params ?? {}) : {});
    setStatus(undefined);
  };
  const run = async (f: () => Promise<PolicySettings>, done: string) => {
    setBusy(true);
    setStatus(undefined);
    try {
      show(await f());
      setStatus({ ok: true, text: done });
    } catch (err) {
      setStatus({ ok: false, text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (invalid) return;
    void run(
      () => api.setPolicy({ name, params: formParams(spec, values) }),
      "Saved. Every sandbox without a policy of its own follows it now.",
    );
  };

  return (
    <section className="panel settings">
      <header className="panel-head">
        <h2>Sleep policy</h2>
        <p className="muted">
          When an idle sandbox falls asleep: its files go to S3, and its pod and disk are deleted. This applies to every
          sandbox created without the demo option. Changes take effect at once.
        </p>
      </header>
      <p className="now">
        In use: <strong>{current.name}</strong> <span className="muted">({sources[current.source] ?? current.source})</span>
      </p>
      {current.invalid && (
        <p className="warn" role="alert">
          A saved policy was skipped, so the last good one is still in use: {current.invalid}
        </p>
      )}
      <form onSubmit={save}>
        <fieldset className="choices">
          <legend>Policy</legend>
          {current.specs.map((s) => (
            <label key={s.name} className={`choice${s.name === name ? " on" : ""}`}>
              <input type="radio" name="policy" value={s.name} checked={s.name === name} onChange={() => pick(s.name)} />
              <span>
                <strong>{s.name}</strong>
                <span className="muted">{helpText(s.name, s.help)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {spec?.params?.length ? (
          <fieldset className="params">
            <legend>Options</legend>
            {spec.params.map((p) => (
              <label key={p.name} className="param">
                <span className="param-name">
                  {paramLabel(p.name)}
                  <code className="param-key">{p.name}</code>
                </span>
                <input
                  name={p.name}
                  value={values[p.name] ?? ""}
                  placeholder={p.default || "(none)"}
                  aria-invalid={errors[p.name] ? true : undefined}
                  onChange={(e) => setValues({ ...values, [p.name]: e.target.value })}
                />
                <span className={errors[p.name] ? "error" : "muted"}>
                  {errors[p.name] ?? (
                    <>
                      {helpText(p.name, p.help)}
                      {p.default && ` Default: ${p.default}.`}
                    </>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
        ) : null}
        <div className={`savebar${dirty ? " dirty" : ""}`}>
          <span className="muted">{dirty ? "You have unsaved changes." : "No changes."}</span>
          <span className="spacer" />
          <button
            type="button"
            disabled={busy || current.source !== "sbx-policy"}
            title={current.source !== "sbx-policy" ? "Already the default" : "Drop the policy set here"}
            onClick={() => void run(api.resetPolicy, "Reset to the default.")}
          >
            Reset to default
          </button>
          <button type="submit" className="primary" disabled={busy || !spec || !dirty || invalid}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
        {status && (
          <p className={status.ok ? "ok" : "error"} role="status">
            {status.text}
          </p>
        )}
      </form>
    </section>
  );
}
