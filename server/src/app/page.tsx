import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/actions/auth";
import { getAuthAdapter } from "@/lib/auth";

// Placeholder home page for milestone 1. Replaced by /recordings in milestone 6.
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Roomi Notetaker</h1>
      <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
        <CurrentUser />
      </Suspense>
    </main>
  );
}

async function CurrentUser() {
  const user = await getAuthAdapter().getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="flex items-center justify-between gap-4">
      <p>
        Signed in as <span className="font-medium">{user.username ?? "unknown"}</span>
      </p>
      <form action={signOutAction}>
        <button
          type="submit"
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
