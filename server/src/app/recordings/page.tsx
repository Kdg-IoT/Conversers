import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime, formatSeconds, languageLabel } from "@/lib/recordings/format";
import { listRecordings } from "@/lib/recordings/queries";

export const metadata: Metadata = { title: "Recordings · Roomi Notetaker" };

export default function RecordingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
        <AppHeader next="/recordings" />
        <h1 className="text-2xl font-semibold">Recordings</h1>
        <RecordingList />
      </Suspense>
    </main>
  );
}

async function RecordingList() {
  const recordings = await listRecordings();
  if (recordings.length === 0) {
    return <p className="text-neutral-500">No recordings yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {recordings.map((r) => (
        <li key={r.id}>
          <Link
            href={`/recordings/${r.id}`}
            className="block rounded-lg border border-neutral-200 p-4 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-medium">{formatDateTime(r.recordedAt)}</span>
              {r.ownerName && (
                <span className="text-neutral-600 dark:text-neutral-400">{r.ownerName}</span>
              )}
              <span className="text-neutral-500">{formatSeconds(r.durationS)}</span>
              {languageLabel(r.language) && (
                <span className="text-neutral-500">{languageLabel(r.language)}</span>
              )}
              <span className="ml-auto">
                <StatusBadge status={r.status} />
              </span>
            </div>
            {r.preview && (
              <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">{r.preview}</p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
