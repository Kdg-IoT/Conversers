import type { Metadata } from "next";
import { Suspense } from "react";
import { LinkForm } from "./link-form";

export const metadata: Metadata = { title: "Link device · Roomi Notetaker" };

/**
 * Opened by scanning the QR code on the device's setup page. Linking happens
 * only after the user confirms (a POST), never on page load, so link
 * previews and prefetches can't claim a device.
 */
export default function LinkDevicePage({ params }: PageProps<"/link/[code]">) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-2xl font-semibold">Link device</h1>
        <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
          <LinkFormForCode params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function LinkFormForCode({ params }: Pick<PageProps<"/link/[code]">, "params">) {
  const { code } = await params;
  return <LinkForm code={code.toUpperCase()} />;
}
