"use server";

import { redirect } from "next/navigation";
import { getAuthAdapter } from "@/lib/auth";
import { signInSchema } from "@/lib/auth/schemas";

export type SignInState = { error: string | null };

export async function signInAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid email address and password." };
  }

  const result = await getAuthAdapter().signIn(parsed.data);
  if (!result.ok) {
    return {
      error:
        result.error === "invalid_credentials"
          ? "Email or password is incorrect."
          : "Something went wrong. Please try again.",
    };
  }

  redirect("/");
}

export async function signOutAction(): Promise<void> {
  await getAuthAdapter().signOut();
  redirect("/login");
}
