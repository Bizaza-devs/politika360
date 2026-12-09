// Username + password accounts on top of Supabase Auth, which is email-based: a username maps to a synthetic
// address that never receives mail. Passwords go straight to Supabase; this code never stores or logs them.
// Kept free of browser APIs so it can be unit-tested with a mocked client.

/** The part after the @ in the synthetic login address. Changing it later locks out existing accounts. */
export const AUTH_EMAIL_DOMAIN = process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN?.trim() || "users.politika360.invalid";
export const USERNAME_RE = /^[a-z0-9_.-]{3,20}$/;
export const MIN_PASSWORD = 8;

export const normalizeUsername = (raw: string) => raw.trim().toLowerCase();
export const usernameToEmail = (username: string) => `${normalizeUsername(username)}@${AUTH_EMAIL_DOMAIN}`;

/** Why a username cannot be used (in Hungarian), or null. Expects a normalised username. */
export function usernameError(u: string): string | null {
  if (u.length < 3) return "A felhasználónév legalább 3 karakter.";
  if (u.length > 20) return "A felhasználónév legfeljebb 20 karakter.";
  if (!USERNAME_RE.test(u)) return "Csak kisbetű, szám, pont, kötőjel és aláhúzás lehet benne (ékezet és szóköz nem).";
  return null;
}

export function passwordError(p: string): string | null {
  return p.length < MIN_PASSWORD ? `A jelszó legalább ${MIN_PASSWORD} karakter.` : null;
}

export function recoveryEmailError(e: string): string | null {
  if (!e.trim()) return null;
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim()) ? null : "Ez nem tűnik e-mail-címnek.";
}

/** The slice of the Supabase client the account code uses; tests pass a mock with the same shape. */
export interface AuthClient {
  auth: {
    signUp(args: { email: string; password: string; options?: { data?: Record<string, string> } }): Promise<{ data: { user: { id: string } | null; session: unknown }; error: AuthLikeError | null }>;
    signInWithPassword(args: { email: string; password: string }): Promise<{ data: { user: { id: string } | null }; error: AuthLikeError | null }>;
    signOut(): Promise<{ error: AuthLikeError | null }>;
  };
}
export type AuthLikeError = { message: string; code?: string; status?: number };
export type AuthResult = { ok: true; userId: string } | { ok: false; error: string };

/** A Supabase Auth error in plain Hungarian. Never echoes the password. */
export function authErrorMessage(err: AuthLikeError): string {
  const code = err.code ?? "";
  const msg = err.message ?? "";
  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) return "Hibás felhasználónév vagy jelszó.";
  if (code === "user_already_exists" || /already registered|already exists/i.test(msg)) return "Ez a felhasználónév már foglalt.";
  if (code === "weak_password" || /password should/i.test(msg)) return `Túl gyenge jelszó: legalább ${MIN_PASSWORD} karakter, és ne legyen könnyen kitalálható.`;
  if (code === "email_not_confirmed") return "A fiókok beállítása még nincs kész (e-mail-megerősítés be van kapcsolva). Szólj a szerkesztőknek.";
  if (code === "email_address_invalid") return "A fiókok beállítása még nincs kész (a belépési cím domainje). Szólj a szerkesztőknek.";
  if (code === "signup_disabled") return "A regisztráció most szünetel.";
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || err.status === 429) return "Túl sok próbálkozás. Várj pár percet.";
  if (/fetch|network/i.test(msg)) return "Nem érjük el a szervert. Ellenőrizd a netet, és próbáld újra.";
  return "Valami nem sikerült. Próbáld újra később.";
}

export async function signUp(
  client: AuthClient,
  { username, password, recoveryEmail = "" }: { username: string; password: string; recoveryEmail?: string },
): Promise<AuthResult> {
  const u = normalizeUsername(username);
  const problem = usernameError(u) ?? passwordError(password) ?? recoveryEmailError(recoveryEmail);
  if (problem) return { ok: false, error: problem };
  const data: Record<string, string> = { username: u };
  if (recoveryEmail.trim()) data.recovery_email = recoveryEmail.trim();
  const { data: res, error } = await client.auth.signUp({ email: usernameToEmail(u), password, options: { data } });
  if (error) return { ok: false, error: authErrorMessage(error) };
  // With email confirmation on, Supabase returns a user but no session: the account could never be used.
  if (!res.session || !res.user) return { ok: false, error: authErrorMessage({ message: "", code: "email_not_confirmed" }) };
  return { ok: true, userId: res.user.id };
}

export async function signIn(client: AuthClient, { username, password }: { username: string; password: string }): Promise<AuthResult> {
  const u = normalizeUsername(username);
  if (usernameError(u) || !password) return { ok: false, error: "Hibás felhasználónév vagy jelszó." };
  const { data, error } = await client.auth.signInWithPassword({ email: usernameToEmail(u), password });
  if (error || !data.user) return { ok: false, error: authErrorMessage(error ?? { message: "" }) };
  return { ok: true, userId: data.user.id };
}

export async function signOut(client: AuthClient): Promise<void> {
  await client.auth.signOut();
}

/** The username part of a synthetic login address, for showing who is signed in. */
export const usernameFromEmail = (email: string | undefined) => (email ?? "").split("@")[0];
