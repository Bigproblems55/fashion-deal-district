const transientCodes = new Set(['P1001', 'P1002', 'P2024', 'P2028', 'ETIMEDOUT', 'ENETUNREACH', 'ECONNRESET', 'EPIPE']);

function errorCode(error: unknown) {
  if (typeof error !== 'object' || error === null) return '';
  if ('code' in error && typeof error.code === 'string') return error.code;
  if ('cause' in error) return errorCode(error.cause);
  return '';
}

export async function withPrismaRetry<T>(operation: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!transientCodes.has(errorCode(error)) || attempt === retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
  throw lastError;
}
