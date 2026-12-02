import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { Api, errorText } from "./api.ts";
import { useFleet, useRoute, useTitle } from "./hooks.ts";
import { Sandboxes } from "./pages/Sandboxes.tsx";
import { Settings } from "./pages/Settings.tsx";
import { saveToken, takeToken } from "./session.ts";
import { product } from "./words.ts";

export function App() {
  const [token, setToken] = useState(() => takeToken(location, history, sessionStorage));
  const [notice, setNotice] = useState<string>();
  const signOut = useCallback((why?: string) => {
    saveToken(sessionStorage, null);
    setNotice(why);
    setToken(null);
  }, []);
  if (!token) {
    return (
      <SignIn
        notice={notice}
        onToken={(t) => {
          saveToken(sessionStorage, t);
          setToken(t);
        }}
      />
    );
  }
  return <Shell token={token} signOut={signOut} />;
}

function Shell({ token, signOut }: { token: string; signOut: (why?: string) => void }) {
  const api = useMemo(() => new Api(token), [token]);
  const [route, go] = useRoute();
  const rejected = useCallback(() => signOut("Your session ended: the gateway no longer accepts that token."), [signOut]);
  const fleet = useFleet(api, rejected);
  // Offline only after a first connection: the first load says "Loading…".
  const [wasLive, setWasLive] = useState(false);
  useEffect(() => {
    if (fleet.live) setWasLive(true);
  }, [fleet.live]);
  const offline = wasLive && !fleet.live;
  return (
    <div className="app">
      <header className="top">
        <a
          className="brand"
          href="/ui/"
          onClick={(e) => {
            e.preventDefault();
            go({ page: "sandboxes" });
          }}
        >
          <Logo />
          <span className="long">{product}</span>
          <span className="short">Agent Sandbox</span>
        </a>
        <nav aria-label="Pages">
          <button
            type="button"
            className={route.page === "sandboxes" ? "on" : ""}
            aria-current={route.page === "sandboxes" ? "page" : undefined}
            onClick={() => go({ page: "sandboxes" })}
          >
            Sandboxes
          </button>
          <button
            type="button"
            className={route.page === "settings" ? "on" : ""}
            aria-current={route.page === "settings" ? "page" : undefined}
            onClick={() => go({ page: "settings" })}
          >
            Settings
          </button>
        </nav>
        <span className="spacer" />
        <span className={`live${fleet.live ? " on" : ""}`} title={fleet.error}>
          {fleet.live ? "Live" : offline ? "Reconnecting…" : "Connecting…"}
        </span>
        <button type="button" className="quiet" onClick={() => signOut()}>
          Sign out
        </button>
      </header>
      {offline && (
        <div className="banner" role="status">
          <strong>Connection lost.</strong> Reconnecting to the gateway… What you see may be out of date, and actions are
          paused until it's back.
        </div>
      )}
      {route.page === "settings" ? (
        <Settings api={api} />
      ) : (
        <Sandboxes
          api={api}
          fleet={fleet}
          offline={offline}
          selected={route.selected}
          select={(k, replace) => go({ page: "sandboxes", selected: k }, replace)}
        />
      )}
    </div>
  );
}

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 16 16" aria-hidden="true">
      <rect width="16" height="16" rx="3.5" fill="var(--accent)" />
      <path d="M10 3.6a4.6 4.6 0 1 0 2.6 7.6A4 4 0 0 1 10 3.6z" fill="#fff" />
    </svg>
  );
}

function SignIn({ notice, onToken }: { notice?: string; onToken: (t: string) => void }) {
  useTitle("Sign in");
  const [value, setValue] = useState("");
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = value.trim();
    setBusy(true);
    setError(undefined);
    try {
      await new Api(t).policy(); // admin only: checks the token
      onToken(t);
    } catch (err) {
      setError(errorText(err));
      input.current?.select();
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="signin">
      <form className="panel" onSubmit={submit}>
        <div className="signin-brand">
          <Logo />
          <h1>{product}</h1>
        </div>
        <p className="muted">
          AI-agent sandboxes that sleep in S3 when idle and wake while the LLM is still thinking.
        </p>
        <label>
          Admin token
          <input
            ref={input}
            type="password"
            autoComplete="off"
            required
            value={value}
            aria-invalid={error ? true : undefined}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="hint muted">
          <code>make ui</code> prints a link that signs you in. The token is also in the{" "}
          <code>sbx-gateway-admin</code> Secret.
        </p>
      </form>
    </main>
  );
}
