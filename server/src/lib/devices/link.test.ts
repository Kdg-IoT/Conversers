import { describe, expect, it, vi } from "vitest";
import { claimDevice } from "./link";

function clientReturning(result: { data: unknown; error: { message: string } | null }) {
  const rpc = vi.fn().mockResolvedValue(result);
  return { client: { rpc } as unknown as Parameters<typeof claimDevice>[0], rpc };
}

describe("claimDevice", () => {
  it("normalises the code and returns the device name", async () => {
    const { client, rpc } = clientReturning({
      data: [{ device_id: "d1", device_name: "Device 1" }],
      error: null,
    });
    expect(await claimDevice(client, " abcd2345 ")).toEqual({ ok: true, deviceName: "Device 1" });
    expect(rpc).toHaveBeenCalledWith("claim_device", { p_code: "ABCD2345" });
  });

  it("does not call the database for a malformed code", async () => {
    const { client, rpc } = clientReturning({ data: null, error: null });
    expect(await claimDevice(client, "nope")).toEqual({ ok: false, error: "invalid_code" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["link_code_invalid", "invalid_code"],
    ["device_already_linked", "already_linked"],
    ["not_authenticated", "no_profile"],
    ["something else", "unknown"],
  ])("maps %s to %s", async (message, error) => {
    const { client } = clientReturning({ data: null, error: { message } });
    expect(await claimDevice(client, "ABCD2345")).toEqual({ ok: false, error });
  });
});
