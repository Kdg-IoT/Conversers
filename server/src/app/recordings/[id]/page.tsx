import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AppHeader } from "@/components/app-header";
import { getAuthAdapter } from "@/lib/auth";
import { StatusBadge } from "@/components/status-badge";
import {
  formatDateTime,
  formatSeconds,
  languageLabel,
  parseSegments,
} from "@/lib/recordings/format";
import { getRecording } from "@/lib/recordings/queries";

export const metadata: Metadata = { title: "Transcript · Roomi Notetaker" };

export default function RecordingPage({ params }: PageProps<"/recordings/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
        <RecordingView params={params} />
      </Suspense>
    </main>
  );
}

async function RecordingView({ params }: Pick<PageProps<"/recordings/[id]">, "params">) {
  const { id } = await params;
  // Check the session first: without it RLS hides the recording and we would show a 404.
  const user = await getAuthAdapter().getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/recordings/${id}`)}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const recording = await getRecording(id);
  if (!recording) notFound();

  const segments = parseSegments(recording.transcript?.segments ?? null);

  return (
    <>
      <AppHeader next={`/recordings/${id}`} />
      <Link href="/recordings" className="text-sm text-neutral-500 hover:underline">
        ← All recordings
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{formatDateTime(recording.recordedAt)}</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-600 dark:text-neutral-400">
          {recording.ownerName && <span>{recording.ownerName}</span>}
          <span>{formatSeconds(recording.durationS)}</span>
          {languageLabel(recording.language) && <span>{languageLabel(recording.language)}</span>}
          <StatusBadge status={recording.status} />
        </div>
      </div>

      {!recording.transcript ? (
        <p className="text-neutral-500">
          {recording.status === "failed"
            ? "Transcription failed. It is retried automatically."
            : "The transcript is not ready yet."}
        </p>
      ) : segments.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {segments.map((s, i) => (
            <li key={i} className="flex gap-4">
              <span className="w-14 shrink-0 pt-0.5 text-right font-mono text-xs text-neutral-500">
                {formatSeconds(s.start)}
              </span>
              <p className="leading-relaxed">{s.text.trim()}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="whitespace-pre-wrap leading-relaxed">{recording.transcript.text}</p>
      )}
    </>
  );
}
