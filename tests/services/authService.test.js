import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/services/supabase", async () => {
  const { createFakeSupabase } = await import("../helpers/fakeSupabase");
  return { supabase: createFakeSupabase() };
});

import { supabase } from "../../src/services/supabase";
import {
  fetchProfile,
  getSession,
  onAuthChange,
  signIn,
  signOut,
  signUp,
} from "../../src/services/authService";

beforeEach(() => vi.clearAllMocks());

describe("authService", () => {
  it("returns the current session", async () => {
    const session = { access_token: "token-1" };
    supabase.auth.getSession.mockResolvedValueOnce({ data: { session }, error: null });

    const { data } = await getSession();

    expect(data.session).toBe(session);
  });

  it("subscribes to sign-in and sign-out changes", () => {
    const callback = vi.fn();

    const { data } = onAuthChange(callback);

    expect(supabase.auth.onAuthStateChange).toHaveBeenCalledWith(callback);
    expect(data.subscription.unsubscribe).toEqual(expect.any(Function));
  });

  it("reads only the profile of the given user", async () => {
    const profile = { id: "user-1", full_name: "Ana Pérez" };
    supabase.query.maybeSingle.mockResolvedValueOnce({ data: profile, error: null });

    const { data } = await fetchProfile("user-1");

    expect(supabase.from).toHaveBeenCalledWith("profiles");
    expect(supabase.query.eq).toHaveBeenCalledWith("id", "user-1");
    expect(data).toEqual(profile);
  });

  it("registers the student with the full name stored in the account data", async () => {
    await signUp("Ana Pérez", "ana@example.com", "Secreta123");

    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "Secreta123",
      options: { data: { full_name: "Ana Pérez" } },
    });
  });

  it("returns the error when registration fails", async () => {
    supabase.auth.signUp.mockResolvedValueOnce({ data: null, error: { message: "User already registered" } });

    const { error } = await signUp("Ana Pérez", "ana@example.com", "Secreta123");

    expect(error.message).toBe("User already registered");
  });

  it("signs in with email and password", async () => {
    await signIn("ana@example.com", "Secreta123");

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "Secreta123",
    });
  });

  it("returns the error when the credentials are wrong", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: null,
      error: { message: "Invalid login credentials" },
    });

    const { error } = await signIn("ana@example.com", "mala");

    expect(error.message).toBe("Invalid login credentials");
  });

  it("signs out", async () => {
    const { error } = await signOut();

    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(error).toBeNull();
  });
});
