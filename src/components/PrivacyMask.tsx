"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Two device preferences, kept in cookies so the server renders the right state first and nothing flashes on load:
// pp_hide (hide amounts on screen) and pp_motion (pause the overview animation). Neither holds anything sensitive.
// Hiding is visual only (globals.css, [data-hide-amounts]): stored data and access rules don't change.
type Prefs = { hide: boolean; paused: boolean; setHide: (v: boolean) => void; setPaused: (v: boolean) => void };
const Ctx = createContext<Prefs>({ hide: false, paused: false, setHide: () => {}, setPaused: () => {} });
export const usePrivacy = () => useContext(Ctx);

const save = (name: string, on: boolean) => {
  document.cookie = `${name}=${on ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
};

export function PrivacyProvider({ hide: hide0, paused: paused0, children }: { hide: boolean; paused: boolean; children: React.ReactNode }) {
  const [hide, setHideState] = useState(hide0);
  const [paused, setPausedState] = useState(paused0);
  // Dialogs render outside this wrapper, so the page root carries the attribute too.
  useEffect(() => {
    document.documentElement.dataset.hideAmounts = String(hide);
    return () => { delete document.documentElement.dataset.hideAmounts; };
  }, [hide]);
  const setHide = useCallback((v: boolean) => { save("pp_hide", v); setHideState(v); }, []);
  const setPaused = useCallback((v: boolean) => { save("pp_motion", v); setPausedState(v); }, []);
  const value = useMemo(() => ({ hide, paused, setHide, setPaused }), [hide, paused, setHide, setPaused]);
  return <Ctx.Provider value={value}><div data-hide-amounts={String(hide)} className="contents">{children}</div></Ctx.Provider>;
}

/** The switch on Data & privacy. The overview has its own eye button bound to the same preference. */
export function HideAmountsToggle() {
  const { hide, setHide } = usePrivacy();
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer">
      <span>
        <span className="block font-medium">Hide amounts on screen</span>
        <span className="block text-sm text-muted">Shows •••• in place of balances, totals and transaction amounts on this device. Useful in public.</span>
      </span>
      <input type="checkbox" role="switch" className="size-5 accent-[var(--brand)]" checked={hide} onChange={(e) => setHide(e.target.checked)} />
    </label>
  );
}
