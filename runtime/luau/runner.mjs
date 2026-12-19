import { Worker } from "node:worker_threads";

const DEFAULT_TIMEOUT_MS = 2_000;
const DEFAULT_MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 1024 * 1024;

export async function runLuau(source, options = {}) {
  if (typeof source !== "string") throw new TypeError("source must be a string");
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxOutputBytes = options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
  const chunkName = options.chunkName ?? "FairwellScript";

  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new RangeError(`timeoutMs must be an integer from 1 to ${MAX_TIMEOUT_MS}`);
  }
  if (!Number.isInteger(maxOutputBytes) || maxOutputBytes < 1 || maxOutputBytes > MAX_OUTPUT_BYTES) {
    throw new RangeError(`maxOutputBytes must be an integer from 1 to ${MAX_OUTPUT_BYTES}`);
  }
  if (typeof chunkName !== "string" || chunkName.length > 256) {
    throw new TypeError("chunkName must be a string no longer than 256 characters");
  }

  const startedAt = Date.now();
  return await new Promise((resolve) => {
    let settled = false;
    const worker = new Worker(new URL("./worker.mjs", import.meta.url), {
      workerData: { source, chunkName, maxOutputBytes }
    });

    const finish = async (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      await worker.terminate().catch(() => {});
      resolve({ ...result, durationMs: Date.now() - startedAt });
    };

    const timer = setTimeout(() => {
      void finish({
        ok: false, output: [], values: [], truncated: false, timedOut: true,
        error: `Execution exceeded ${timeoutMs} ms and the worker was terminated.`
      });
    }, timeoutMs);

    worker.once("message", (message) => void finish({ ...message, timedOut: false }));
    worker.once("error", (error) => void finish({
      ok: false, output: [], values: [], truncated: false, timedOut: false, error: error.message
    }));
    worker.once("exit", (code) => {
      if (!settled && code !== 0) void finish({
        ok: false, output: [], values: [], truncated: false, timedOut: false,
        error: `Luau worker exited unexpectedly (code ${code}).`
      });
    });
  });
}

export const runtimeLimits = Object.freeze({
  defaultTimeoutMs: DEFAULT_TIMEOUT_MS,
  maxTimeoutMs: MAX_TIMEOUT_MS,
  defaultMaxOutputBytes: DEFAULT_MAX_OUTPUT_BYTES,
  maxOutputBytes: MAX_OUTPUT_BYTES
});
