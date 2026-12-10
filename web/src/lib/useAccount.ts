"use client";

import { useCallback, useEffect, useState } from "react";
import { signIn as authSignIn, signOut as authSignOut, signUp as authSignUp, usernameFromEmail, type AuthClient, type AuthResult } from "./auth";
import { getPrefs, setPrefs } from "./prefs";
import { getSaved, replaceSaved } from "./saved";
import { accountsEnabled, getSupabase } from "./supabase";
import { startMirroring, supabaseStore, syncOnSignIn, type DataClient, type LocalStore } from "./sync";

export type AccountState =
  | { status: "off" } // the site was built without Supabase: everything stays in this browser
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; username: string; syncError?: string };

const local: LocalStore = { getSaved, replaceSaved, getPrefs, setPrefs };
const SYNC_ERROR = "A fiókoddal most nem tudtunk szinkronizálni; ebben a böngészőben minden megvan, később újra próbáljuk.";

/**
 * The reader's account: session state, sign-in / sign-up / sign-out, and the sync between this browser and the
 * account (merge on sign-in, then mirroring every change). Signing out keeps everything in this browser.
 */
export function useAccount() {
  const [state, setState] = useState<AccountState>(accountsEnabled ? { status: "loading" } : { status: "off" });

  useEffect(() => {
    if (!accountsEnabled) return;
    let alive = true;
    let stopMirror = () => {};
    let unsubscribe = () => {};
    let currentUser: string | null = null;
    getSupabase().then((client) => {
      if (!alive) return;
      if (!client) return setState({ status: "off" });
      const begin = async (user: { id: string; email?: string } | null) => {
        if (user?.id === currentUser) return;
        currentUser = user?.id ?? null;
        stopMirror();
        stopMirror = () => {};
        if (!user) return setState({ status: "signedOut" });
        const username = usernameFromEmail(user.email);
        setState({ status: "signedIn", username });
        const store = supabaseStore(client as unknown as DataClient, user.id);
        const fail = () => alive && setState({ status: "signedIn", username, syncError: SYNC_ERROR });
        try {
          await syncOnSignIn(store, local);
        } catch {
          fail();
        }
        if (alive && currentUser === user.id) stopMirror = startMirroring(store, local, fail);
      };
      // Supabase calls must not run inside the auth callback itself (they would wait on its lock).
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        window.setTimeout(() => void begin(session?.user ?? null), 0);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => {
      alive = false;
      stopMirror();
      unsubscribe();
    };
  }, []);

  const withClient = useCallback(async (fn: (c: AuthClient) => Promise<AuthResult>): Promise<AuthResult> => {
    const client = await getSupabase();
    if (!client) return { ok: false, error: "A fiókok még nem érhetők el." };
    try {
      return await fn(client as unknown as AuthClient);
    } catch {
      return { ok: false, error: "Nem érjük el a szervert. Ellenőrizd a netet, és próbáld újra." };
    }
  }, []);

  const signIn = useCallback((username: string, password: string) => withClient((c) => authSignIn(c, { username, password })), [withClient]);
  const signUp = useCallback(
    (username: string, password: string, recoveryEmail: string) => withClient((c) => authSignUp(c, { username, password, recoveryEmail })),
    [withClient],
  );
  const signOut = useCallback(async () => {
    const client = await getSupabase();
    if (client) await authSignOut(client as unknown as AuthClient).catch(() => {});
  }, []);

  return { state, signIn, signUp, signOut };
}
