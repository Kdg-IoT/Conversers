import { z } from "zod";

/** Lowercase letters, digits, dot, dash, underscore; 3–32 chars, e.g. "jan.peeters". */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(3)
      .max(32)
      .regex(/^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/),
  );

export const signInSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1).max(256),
});
