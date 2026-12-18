import type { FastifyError, FastifyInstance } from 'fastify';
import type { ApiError, ErrorCode } from '@marketplace/shared';
import { ZodError, type ZodType, type ZodTypeDef } from 'zod';

/** An error that is safe to show to API clients, rendered in the contract error shape. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = (what: string) => new AppError(404, 'not_found', `${what} not found`);

/** Parses `data` with a zod schema, turning failures into a 400 validation_error. */
export function parseInput<T>(schema: ZodType<T, ZodTypeDef, unknown>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new AppError(400, 'validation_error', formatZodError(result.error));
  return result.data;
}

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
    .join('; ');
}

function body(code: ErrorCode, message: string): ApiError {
  return { error: { code, message } };
}

/** Installs the error and not-found handlers so every error response matches the contract. */
export function registerErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError | Error, request, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send(body(err.code, err.message));
    }
    if (err instanceof ZodError) {
      return reply.status(400).send(body('validation_error', formatZodError(err)));
    }
    // Fastify's own client errors (malformed JSON, unsupported content type, body too large...).
    const statusCode = 'statusCode' in err ? err.statusCode : undefined;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(400).send(body('validation_error', err.message));
    }
    request.log.error({ err }, 'unhandled error');
    return reply.status(500).send(body('internal_error', 'Internal server error'));
  });

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send(body('not_found', `Route ${request.method} ${request.url} not found`));
  });
}
