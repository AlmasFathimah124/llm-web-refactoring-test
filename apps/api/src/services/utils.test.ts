import { createHash } from "crypto";
import { describe, expect, it } from "vitest";
import { hashPassword, isLegacyPasswordHash, verifyPassword } from "./utils";

describe("hashPassword", () => {
	it("produces a scrypt-prefixed hash", async () => {
		const hash = await hashPassword("password123");
		expect(hash.startsWith("scrypt$")).toBe(true);
	});

	it("produces different hashes for the same password (per-user salt)", async () => {
		const hash1 = await hashPassword("samepassword");
		const hash2 = await hashPassword("samepassword");
		expect(hash1).not.toBe(hash2);
	});
});

describe("verifyPassword", () => {
	it("accepts the correct password against a scrypt hash", async () => {
		const hash = await hashPassword("mypassword");
		await expect(verifyPassword("mypassword", hash)).resolves.toBe(true);
	});

	it("rejects an incorrect password against a scrypt hash", async () => {
		const hash = await hashPassword("mypassword");
		await expect(verifyPassword("wrongpassword", hash)).resolves.toBe(false);
	});

	it("accepts the correct password against a legacy SHA-256 hash", async () => {
		const legacyHash = createHash("sha256").update("mypassword" + "salt").digest("hex");
		await expect(verifyPassword("mypassword", legacyHash)).resolves.toBe(true);
	});

	it("rejects an incorrect password against a legacy SHA-256 hash", async () => {
		const legacyHash = createHash("sha256").update("mypassword" + "salt").digest("hex");
		await expect(verifyPassword("wrongpassword", legacyHash)).resolves.toBe(false);
	});
});

describe("isLegacyPasswordHash", () => {
	it("returns true for a plain hex hash (legacy SHA-256 format)", () => {
		const legacyHash = createHash("sha256").update("x" + "salt").digest("hex");
		expect(isLegacyPasswordHash(legacyHash)).toBe(true);
	});

	it("returns false for a scrypt-prefixed hash", async () => {
		const hash = await hashPassword("x");
		expect(isLegacyPasswordHash(hash)).toBe(false);
	});
});
