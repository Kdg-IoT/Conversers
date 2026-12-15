import { describe, expect, it, vi } from "vitest";
import {
  SupabaseLocalAuthAdapter,
  type SupabaseAuthClient,
} from "./supabase-local-adapter";

const user = { id: "user-1", email: "student@example.com" };

function makeAdapter(auth: Record<string, unknown>) {
  const client = { auth } as unknown as SupabaseAuthClient;
  return new SupabaseLocalAuthAdapter(async () => client);
}

describe("SupabaseLocalAuthAdapter", () => {
  describe("getCurrentUser", () => {
    it("returns the user when the session is valid", async () => {
      const adapter = makeAdapter({
        getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      });
      await expect(adapter.getCurrentUser()).resolves.toEqual({
        id: "user-1",
        email: "student@example.com",
      });
    });

    it("returns null when there is no session", async () => {
      const adapter = makeAdapter({
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { message: "Auth session missing!" },
        }),
      });
      await expect(adapter.getCurrentUser()).resolves.toBeNull();
    });

    it("maps a missing email to null", async () => {
      const adapter = makeAdapter({
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "u2" } }, error: null }),
      });
      await expect(adapter.getCurrentUser()).resolves.toEqual({
        id: "u2",
        email: null,
      });
    });
  });

  describe("signIn", () => {
    it("returns the user on correct credentials", async () => {
      const signInWithPassword = vi
        .fn()
        .mockResolvedValue({ data: { user }, error: null });
      const adapter = makeAdapter({ signInWithPassword });

      const result = await adapter.signIn({
        email: "student@example.com",
        password: "pw",
      });

      expect(signInWithPassword).toHaveBeenCalledWith({
        email: "student@example.com",
        password: "pw",
      });
      expect(result).toEqual({
        ok: true,
        user: { id: "user-1", email: "student@example.com" },
      });
    });

    it("returns invalid_credentials on a wrong password", async () => {
      const adapter = makeAdapter({
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { code: "invalid_credentials", status: 400 },
        }),
      });
      await expect(
        adapter.signIn({ email: "a@b.be", password: "wrong" }),
      ).resolves.toEqual({ ok: false, error: "invalid_credentials" });
    });

    it("returns unknown on other errors", async () => {
      const adapter = makeAdapter({
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: null },
          error: { code: "unexpected_failure", status: 500 },
        }),
      });
      await expect(
        adapter.signIn({ email: "a@b.be", password: "pw" }),
      ).resolves.toEqual({ ok: false, error: "unknown" });
    });
  });

  describe("signOut", () => {
    it("calls Supabase signOut", async () => {
      const signOut = vi.fn().mockResolvedValue({ error: null });
      const adapter = makeAdapter({ signOut });
      await adapter.signOut();
      expect(signOut).toHaveBeenCalledOnce();
    });
  });
});
