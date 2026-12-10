import { describe, expect, it, vi } from "vitest";
import { authErrorMessage, normalizeUsername, signIn, signOut, signUp, usernameError, usernameFromEmail, usernameToEmail, type AuthClient } from "@/lib/auth";

function mockClient(over: Partial<AuthClient["auth"]> = {}): AuthClient & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    auth: {
      signUp: vi.fn(async (a) => (calls.push(a), { data: { user: { id: "u1" }, session: {} }, error: null })),
      signInWithPassword: vi.fn(async (a) => (calls.push(a), { data: { user: { id: "u1" } }, error: null })),
      signOut: vi.fn(async () => ({ error: null })),
      ...over,
    },
  };
}

describe("usernames", () => {
  it("are trimmed and lower-cased, and map to a synthetic address", () => {
    expect(normalizeUsername("  Anna_K ")).toBe("anna_k");
    expect(usernameToEmail("Anna_K")).toBe("anna_k@users.politika360.invalid");
    expect(usernameFromEmail("anna_k@users.politika360.invalid")).toBe("anna_k");
  });
  it("must be 3-20 characters of a-z 0-9 _ . -", () => {
    expect(usernameError("ab")).toMatch(/legalább 3/);
    expect(usernameError("a".repeat(21))).toMatch(/legfeljebb 20/);
    expect(usernameError("árvíz")).toMatch(/Csak kisbetű/);
    expect(usernameError("van szóköz")).toMatch(/Csak kisbetű/);
    expect(usernameError("anna.k-2_x")).toBeNull();
  });
});

describe("signUp", () => {
  it("sends the synthetic address and the username (and optional recovery address) as metadata", async () => {
    const c = mockClient();
    const res = await signUp(c, { username: "Anna", password: "jelszo1234", recoveryEmail: " anna@example.com " });
    expect(res).toEqual({ ok: true, userId: "u1" });
    expect(c.calls[0]).toEqual({
      email: "anna@users.politika360.invalid",
      password: "jelszo1234",
      options: { data: { username: "anna", recovery_email: "anna@example.com" } },
    });
  });
  it("validates before calling Supabase", async () => {
    const c = mockClient();
    expect(await signUp(c, { username: "a b", password: "jelszo1234" })).toMatchObject({ ok: false });
    expect(await signUp(c, { username: "anna", password: "rovid" })).toEqual({ ok: false, error: "A jelszó legalább 8 karakter." });
    expect(await signUp(c, { username: "anna", password: "jelszo1234", recoveryEmail: "nem-email" })).toMatchObject({ ok: false });
    expect(c.auth.signUp).not.toHaveBeenCalled();
  });
  it("explains a taken username, and a project that still requires email confirmation", async () => {
    const taken = mockClient({ signUp: async () => ({ data: { user: null, session: null }, error: { message: "User already registered", code: "user_already_exists" } }) });
    expect(await signUp(taken, { username: "anna", password: "jelszo1234" })).toEqual({ ok: false, error: "Ez a felhasználónév már foglalt." });
    const confirm = mockClient({ signUp: async () => ({ data: { user: { id: "u1" }, session: null }, error: null }) });
    expect(await signUp(confirm, { username: "anna", password: "jelszo1234" })).toMatchObject({ ok: false, error: expect.stringMatching(/megerősítés/) });
  });
  it("never puts the password into an error message", async () => {
    const c = mockClient({ signUp: async () => ({ data: { user: null, session: null }, error: { message: "Password should be at least 6 characters: titkos12345" } }) });
    const res = await signUp(c, { username: "anna", password: "titkos12345" });
    expect(res.ok).toBe(false);
    expect(JSON.stringify(res)).not.toContain("titkos12345");
  });
});

describe("signIn / signOut", () => {
  it("signs in with the mapped address", async () => {
    const c = mockClient();
    expect(await signIn(c, { username: " ANNA ", password: "jelszo1234" })).toEqual({ ok: true, userId: "u1" });
    expect(c.calls[0]).toEqual({ email: "anna@users.politika360.invalid", password: "jelszo1234" });
  });
  it("gives one message for a wrong username or password", async () => {
    const c = mockClient({ signInWithPassword: async () => ({ data: { user: null }, error: { message: "Invalid login credentials", code: "invalid_credentials" } }) });
    expect(await signIn(c, { username: "anna", password: "rossz" })).toEqual({ ok: false, error: "Hibás felhasználónév vagy jelszó." });
    expect(await signIn(c, { username: "x", password: "akarmi" })).toEqual({ ok: false, error: "Hibás felhasználónév vagy jelszó." });
  });
  it("signs out", async () => {
    const c = mockClient();
    await signOut(c);
    expect(c.auth.signOut).toHaveBeenCalledOnce();
  });
  it("maps rate limits and network errors", () => {
    expect(authErrorMessage({ message: "", status: 429 })).toMatch(/Túl sok/);
    expect(authErrorMessage({ message: "Failed to fetch" })).toMatch(/szervert/);
  });
});
