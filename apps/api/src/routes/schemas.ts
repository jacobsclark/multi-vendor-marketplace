// Zod schemas shared by several route files.
import { z } from 'zod';

export const uuid = z.string().uuid();

/** `{ id }` route params where id must be a UUID. */
export const idParams = z.object({ id: uuid });
