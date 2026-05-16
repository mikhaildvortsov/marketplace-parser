const DEFAULT_USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
];

function createSemaphore(limit) {
  let active = 0;
  const queue = [];

  const acquire = () =>
    new Promise((resolve) => {
      if (active < limit) {
        active += 1;
        resolve();
        return;
      }
      queue.push(resolve);
    });

  const release = () => {
    active -= 1;
    const next = queue.shift();
    if (next) {
      active += 1;
      next();
    }
  };

  return { acquire, release };
}

export function createResilientExecutor({
  cacheTtlMs = 30_000,
  concurrency = 4,
  retries = 2,
  baseDelayMs = 100,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  userAgents = DEFAULT_USER_AGENTS,
} = {}) {
  const cache = new Map();
  const semaphore = createSemaphore(Math.max(1, concurrency));
  let uaIndex = 0;

  function nextUserAgent() {
    const userAgent = userAgents[uaIndex % userAgents.length];
    uaIndex += 1;
    return userAgent;
  }

  async function withRetries(task, context) {
    let attempt = 0;
    let lastError;

    while (attempt <= retries) {
      try {
        const value = await task({
          ...context,
          attempt,
          userAgent: nextUserAgent(),
        });
        return { value, attempts: attempt + 1 };
      } catch (error) {
        lastError = error;
        const retryable = error?.retryable !== false;
        if (!retryable || attempt === retries) {
          break;
        }
        const delay = baseDelayMs * 2 ** attempt;
        await sleep(delay);
      }
      attempt += 1;
    }

    throw lastError;
  }

  async function run(cacheKey, task, context = {}) {
    const now = Date.now();
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return { ok: true, value: cached.value, fromCache: true, attempts: 0 };
    }

    await semaphore.acquire();
    try {
      const { value, attempts } = await withRetries(task, context);
      cache.set(cacheKey, { value, expiresAt: now + cacheTtlMs });
      return { ok: true, value, fromCache: false, attempts };
    } catch (error) {
      return {
        ok: false,
        error,
        fromCache: false,
        attempts: retries + 1,
      };
    } finally {
      semaphore.release();
    }
  }

  return { run, cache, nextUserAgent };
}
