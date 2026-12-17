"use client";

import { useActionState } from "react";
import Link from "next/link";
import { linkDeviceAction, type LinkDeviceState } from "@/app/actions/devices";

const initialState: LinkDeviceState = { status: "idle" };

export function LinkForm({ code }: { code: string }) {
  const [state, formAction, pending] = useActionState(linkDeviceAction, initialState);

  if (state.status === "linked") {
    return (
      <div className="flex flex-col gap-4">
        <p role="status">
          <span className="font-medium">{state.deviceName}</span> is now linked to your
          account. Its recordings will appear under your name.
        </p>
        <Link href="/" className="text-sm underline">
          Go to the home page
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="code" value={code} />
      <p>
        Link the device with code{" "}
        <span className="font-mono font-medium tracking-widest">{code}</span> to your
        account? Everything it records will be saved as yours.
      </p>

      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-60 dark:bg-white dark:text-neutral-900"
      >
        {pending ? "Linking…" : "Link device"}
      </button>
    </form>
  );
}
