/**
 * Creates a device and prints its token ONCE (only the hash is stored).
 * Flash the token into the firmware, or use it with scripts/fake-device.ts.
 * The admin panel (milestone 7) will replace this script.
 *
 *   npm run device:create -- --school <school-id> --name "Device 1"
 *
 * Needs in .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.ts";
import { generateDeviceToken, hashDeviceToken } from "../src/lib/devices/token.ts";

const { values } = parseArgs({
  options: {
    school: { type: "string" },
    name: { type: "string" },
  },
});

if (!values.school || !values.name?.trim()) {
  console.error('Usage: npm run device:create -- --school <school-id> --name "Device 1"');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const db = createClient<Database>(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: school } = await db
  .from("schools")
  .select("id, name")
  .eq("id", values.school)
  .maybeSingle();
if (!school) {
  console.error(`No school with id ${values.school}`);
  process.exit(1);
}

const token = generateDeviceToken();
const { data: device, error } = await db
  .from("devices")
  .insert({ school_id: school.id, name: values.name.trim(), token_hash: hashDeviceToken(token) })
  .select("id, name")
  .single();
if (error || !device) {
  console.error(`Creating the device failed: ${error?.message}`);
  process.exit(1);
}

console.log(`✓ Device "${device.name}" (${device.id}) in ${school.name}\n`);
console.log(`Token (shown only now, store it safely):\n\n  ${token}\n`);
