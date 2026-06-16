import type { GrpcSessionPayload } from "@chirp/shared-types";
import jwt from "jsonwebtoken";

export interface AuthContext {
	userId: string;
	username: string;
	role: "user" | "admin" | "moderator";
}

// Read the secret lazily so the process fails on the first actual JWT operation
// rather than at import time (which would break tree-shaking and test isolation).
// Throws clearly if the variable is absent — no silent fallback to a public string.
function getJwtSecret(): string {
	const secret = process.env.GRPC_JWT_SECRET;
	if (!secret) {
		throw new Error(
			"GRPC_JWT_SECRET environment variable is not set. " +
				"Provide a cryptographically random string of at least 32 characters.",
		);
	}
	return secret;
}

/**
 * Validates a session token and returns the auth context
 */
export function validateSessionToken(token: string): AuthContext {
	try {
		const decoded = jwt.verify(token, getJwtSecret()) as GrpcSessionPayload;
		return {
			userId: decoded.userId,
			username: decoded.username,
			role: decoded.role,
		};
	} catch (error) {
		throw new Error("Invalid or expired session token");
	}
}

/**
 * Creates a session token from auth context
 */
export function createSessionToken(
	context: AuthContext,
	expiresInSeconds: number = 7 * 24 * 60 * 60,
): string {
	return jwt.sign(
		{
			userId: context.userId,
			username: context.username,
			role: context.role,
		},
		getJwtSecret(),
		{ expiresIn: expiresInSeconds },
	);
}

/**
 * Requires authentication - throws if token is invalid
 */
export function requireAuth(token: string | undefined): AuthContext {
	if (!token) {
		throw new Error("Authentication required");
	}
	return validateSessionToken(token);
}

/**
 * Requires admin or moderator role
 */
export function requireAdmin(context: AuthContext): void {
	if (context.role !== "admin" && context.role !== "moderator") {
		throw new Error("Admin access required");
	}
}

/**
 * Requires admin role specifically
 */
export function requireSuperAdmin(context: AuthContext): void {
	if (context.role !== "admin") {
		throw new Error("Super admin access required");
	}
}
