import { createHash, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

// Prefix that marks a scrypt-derived hash. Legacy SHA-256 hashes are plain 64-char hex
// with no prefix, so absence of this prefix is the migration signal.
const SCRYPT_PREFIX = "scrypt$";

/**
 * Generate a simple ID
 */
export function generateId(): string {
	return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Hash a password with scrypt + a random per-user salt.
 * Output format: "scrypt$<saltHex>:<derivedKeyHex>"
 */
export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16).toString("hex");
	const derived = (await scryptAsync(password, salt, 64)) as Buffer;
	return `${SCRYPT_PREFIX}${salt}:${derived.toString("hex")}`;
}

/**
 * Returns true when a stored hash was produced by the old SHA-256 path.
 * Used by auth.service to trigger a lazy re-hash on successful login.
 */
export function isLegacyPasswordHash(hash: string): boolean {
	return !hash.startsWith(SCRYPT_PREFIX);
}

/**
 * Verify a password against a stored hash.
 * Supports both the current scrypt format and the legacy SHA-256+static-salt format
 * so that existing users can log in while their hash is migrated on the fly.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
	if (isLegacyPasswordHash(storedHash)) {
		// Legacy path: SHA-256 with hardcoded salt. Only reached during migration.
		const legacyHash = createHash("sha256").update(password + "salt").digest("hex");
		return legacyHash === storedHash;
	}

	const rest = storedHash.slice(SCRYPT_PREFIX.length);
	const colonIdx = rest.indexOf(":");
	if (colonIdx === -1) return false;

	const salt = rest.slice(0, colonIdx);
	const hashHex = rest.slice(colonIdx + 1);
	const derived = (await scryptAsync(password, salt, 64)) as Buffer;
	const expected = Buffer.from(hashHex, "hex");
	if (derived.length !== expected.length) return false;
	return timingSafeEqual(derived, expected);
}

/**
 * Convert Date to protobuf Timestamp
 */
export function toProtoTimestamp(date: Date): { seconds: bigint; nanos: number } {
	const ms = date.getTime();
	return {
		seconds: BigInt(Math.floor(ms / 1000)),
		nanos: (ms % 1000) * 1000000,
	};
}

/**
 * Convert protobuf Timestamp to Date
 */
export function fromProtoTimestamp(timestamp: { seconds: bigint; nanos: number }): Date {
	return new Date(Number(timestamp.seconds) * 1000 + timestamp.nanos / 1000000);
}
