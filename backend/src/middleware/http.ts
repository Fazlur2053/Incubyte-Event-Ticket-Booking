import type {
  ErrorRequestHandler,
  Request,
  RequestHandler,
  Response,
} from "express";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function invalidInput(message: string) {
  return new ApiError(400, "INVALID_INPUT", message);
}

export function notFound(message: string) {
  return new ApiError(404, "NOT_FOUND", message);
}

export function conflict(message: string) {
  return new ApiError(409, "CONFLICT", message);
}

export function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export function objectFields(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw invalidInput("Provide a JSON object.");
  }
  return value as Record<string, unknown>;
}

export function withBody<T>(
  parse: (value: unknown) => T,
  handler: (body: T, request: Request, response: Response) => unknown,
): RequestHandler {
  return (request, response) => handler(parse(request.body), request, response);
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  let problem =
    error instanceof ApiError
      ? error
      : new ApiError(500, "INTERNAL_ERROR", "An unexpected error occurred.");

  if (typeof error === "object" && error !== null && "type" in error) {
    switch (error.type) {
      case "entity.parse.failed":
        problem = invalidInput("The request body contains invalid JSON.");
        break;
      case "entity.too.large":
        problem = new ApiError(
          413,
          "PAYLOAD_TOO_LARGE",
          "The request body is too large.",
        );
        break;
      case "charset.unsupported":
      case "encoding.unsupported":
        problem = new ApiError(
          415,
          "UNSUPPORTED_MEDIA_TYPE",
          "The request encoding is unsupported.",
        );
        break;
    }
  }
  response.status(problem.status).json({
    error: { code: problem.code, message: problem.message },
  });
};
