import { describe, expect, it, vi } from "vitest";
import { AppError, withTracing } from "./logger";

describe("AppError", () => {
	it("has the correct name and message", () => {
		const err = new AppError("something failed");
		expect(err.name).toBe("AppError");
		expect(err.message).toBe("something failed");
	});

	it("defaults to INTERNAL_ERROR code", () => {
		const err = new AppError("oops");
		expect(err.code).toBe("INTERNAL_ERROR");
	});

	it("accepts a custom error code", () => {
		const err = new AppError("not found", "NOT_FOUND");
		expect(err.code).toBe("NOT_FOUND");
	});

	it("is an instance of Error", () => {
		const err = new AppError("err");
		expect(err instanceof Error).toBe(true);
	});
});

describe("withTracing", () => {
	it("passes arguments through to the underlying method", async () => {
		const handler = {
			doWork: vi.fn().mockResolvedValue({ ok: true }),
		};
		const traced = withTracing(handler, "TestService");

		await traced.doWork("arg1", "arg2");

		expect(handler.doWork).toHaveBeenCalledWith("arg1", "arg2");
	});

	it("returns the result from the underlying method", async () => {
		const handler = {
			doWork: vi.fn().mockResolvedValue({ result: 42 }),
		};
		const traced = withTracing(handler, "TestService");

		const result = await traced.doWork();

		expect(result).toEqual({ result: 42 });
	});

	it("re-throws errors from the underlying method", async () => {
		const handler = {
			failMethod: vi.fn().mockRejectedValue(new Error("boom")),
		};
		const traced = withTracing(handler, "TestService");

		await expect(traced.failMethod()).rejects.toThrow("boom");
	});

	it("re-throws AppError with code and instanceof intact", async () => {
		const appErr = new AppError("forbidden", "FORBIDDEN");
		const handler = {
			failMethod: vi.fn().mockRejectedValue(appErr),
		};
		const traced = withTracing(handler, "TestService");

		const thrown = await traced.failMethod().catch((e: unknown) => e);
		expect(thrown).toBeInstanceOf(AppError);
		expect((thrown as AppError).code).toBe("FORBIDDEN");
	});
});
