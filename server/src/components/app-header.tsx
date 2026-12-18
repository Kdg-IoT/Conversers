import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/actions/auth";
import { getAuthAdapter } from "@/lib/auth";

/** Top bar for signed-in pages. Sends visitors without a session to /login. */
export async function AppHeader({ next }: { next: string }) {
  const user = await getAuthAdapter().getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);

  return (
    <header className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
      <Link href="/recordings" className="text-lg font-semibold">
        Roomi Notetaker
      </Link>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-neutral-600 dark:text-neutral-400">{user.username ?? "unknown"}</span>
        <form action={signOutAction}>
          <button
            type="submit"
            className="rounded-md border border-neutral-300 px-3 py-1.5 dark:border-neutral-700"
          >
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
