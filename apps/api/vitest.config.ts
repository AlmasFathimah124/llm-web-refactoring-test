import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		globals: true,
		environment: "node",
		include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
		setupFiles: ["./tests/setup.ts"],
		// Provide the JWT secret for tests that exercise real token signing (auth.service.test.ts).
		// This is set before any module loads, satisfying the lazy getJwtSecret() check.
		env: {
			GRPC_JWT_SECRET: "vitest-test-secret-not-for-production-use-only",
		},
		coverage: {
			provider: "v8",
			reporter: ["text", "json", "html"],
			include: ["src/services/**/*.ts"],
			exclude: ["src/**/*.test.ts"],
		},
	},
});
