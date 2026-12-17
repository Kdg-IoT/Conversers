"use server";

import { redirect } from "next/navigation";
import { getAuthAdapter } from "@/lib/auth";
import { safeNextPath } from "@/lib/auth/redirect";
import { signInSchema } from "@/lib/auth/schemas";

export type SignInState = { error: string | null };

export async function signInAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter your username and password." };
  }

  const result = await getAuthAdapter().signIn(parsed.data);
  if (!result.ok) {
    return {
      error:
        result.error === "invalid_credentials"
          ? "Username or password is incorrect."
          : "Something went wrong. Please try again.",
    };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function signOutAction(): Promise<void> {
  await getAuthAdapter().signOut();
  redirect("/login");
}
