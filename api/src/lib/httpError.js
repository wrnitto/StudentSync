export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what = "Resource") => new HttpError(404, `${what} not found`);

// Wraps async route handlers so thrown errors reach the Express error handler.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Throws a 500 for unexpected Supabase errors.
export function check({ data, error }) {
  if (error) throw new HttpError(500, error.message);
  return data;
}
