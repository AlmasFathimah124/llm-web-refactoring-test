import { AsyncLocalStorage } from "async_hooks";
import { randomUUID } from "crypto";

// ─── Error taxonomy ──────────────────────────────────────────────────────────

export type ErrorCode =
	| "NOT_FOUND"
	| "UNAUTHORIZED"
	| "FORBIDDEN"
	| "CONFLICT"
	| "VALIDATION"
	| "INTERNAL_ERROR";

/**
 * Typed application error. Extends Error so existing handlers that check
 * `error instanceof Error` continue to work without modification.
 * Services can throw AppError to communicate a semantic code; the tracing
 * wrapper records it in the log without changing any response shape.
 */
export class AppError extends Error {
	constructor(
		message: string,
		public readonly code: ErrorCode = "INTERNAL_ERROR",
	) {
		super(message);
		this.name = "AppError";
	}
}

// ─── Trace context ───────────────────────────────────────────────────────────

interface TraceContext {
	traceId: string;
	method: string;
	startedAt: number;
}

const traceStore = new AsyncLocalStorage<TraceContext>();

/** Returns the active trace context, or undefined outside of a traced call. */
export function getTraceContext(): TraceContext | undefined {
	return traceStore.getStore();
}

// ─── Structured logger ───────────────────────────────────────────────────────

type LogData = Record<string, unknown>;

function emit(level: "info" | "warn" | "error", data: LogData): void {
	const ctx = traceStore.getStore();
	const entry = {
		level,
		ts: new Date().toISOString(),
		...(ctx && { traceId: ctx.traceId, method: ctx.method }),
		...data,
	};
	const line = JSON.stringify(entry);
	if (level === "error") {
		console.error(line);
	} else {
		console.log(line);
	}
}

export const logger = {
	info: (data: LogData) => emit("info", data),
	warn: (data: LogData) => emit("warn", data),
	error: (data: LogData) => emit("error", data),
};

// ─── Tracing wrapper ─────────────────────────────────────────────────────────

/**
 * Wraps every method on a gRPC handler object so that each call:
 *   1. Gets a unique traceId stored in AsyncLocalStorage
 *   2. Emits structured logs for request start, end, and any unhandled error
 *
 * Applied once in server.ts at handler registration time.
 * Tests import handler objects directly and bypass this wrapper entirely,
 * so existing test behaviour is unaffected.
 */
export function withTracing<T extends object>(handler: T, service: string): T {
	const traced = Object.create(Object.getPrototypeOf(handler)) as T;

	for (const key of Object.keys(handler) as (keyof T)[]) {
		const fn = handler[key];
		if (typeof fn !== "function") {
			traced[key] = fn;
			continue;
		}

		// biome-ignore lint/suspicious/noExplicitAny: generic handler wrapper
		(traced as any)[key] = async (...args: unknown[]) => {
			const traceId = randomUUID();
			const method = `${service}.${String(key)}`;
			const startedAt = Date.now();

			return traceStore.run({ traceId, method, startedAt }, async () => {
				logger.info({ event: "request.start" });
				try {
					// biome-ignore lint/suspicious/noExplicitAny: generic handler wrapper
					const result = await (fn as any).apply(handler, args);
					logger.info({ event: "request.end", durationMs: Date.now() - startedAt });
					return result;
				} catch (err) {
					logger.error({
						event: "request.error",
						errorCode: err instanceof AppError ? err.code : "INTERNAL_ERROR",
						error: err instanceof Error ? err.message : String(err),
						durationMs: Date.now() - startedAt,
					});
					throw err;
				}
			});
		};
	}

	return traced;
}
