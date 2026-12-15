import { z } from "zod";

export const signInSchema = z.object({
  // Trim/lowercase first, then validate (z.email() checks before transforms).
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(256),
});
