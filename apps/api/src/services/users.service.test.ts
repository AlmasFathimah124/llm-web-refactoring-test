import { describe, expect, it } from "vitest";
import { createTestFollow, createTestPost, createTestUser } from "../../tests/helpers";
import { getUser, updateProfile } from "./users.service";

describe("UsersService", () => {
	describe("getUser", () => {
		it("returns basic user data", async () => {
			const user = await createTestUser({
				username: "basicuser",
				displayName: "Basic User",
			});

			const result = await getUser("basicuser");

			expect(result.id).toBe(user.id);
			expect(result.username).toBe("basicuser");
			expect(result.displayName).toBe("Basic User");
		});

		it("returns correct followerCount and followingCount", async () => {
			const target = await createTestUser({ username: "countuser" });
			const follower1 = await createTestUser();
			const follower2 = await createTestUser();
			await createTestFollow(follower1.id, target.id);
			await createTestFollow(follower2.id, target.id);
			await createTestFollow(target.id, follower1.id);

			const result = await getUser("countuser");

			expect(result.followerCount).toBe(2);
			expect(result.followingCount).toBe(1);
		});

		it("returns correct postCount", async () => {
			const user = await createTestUser({ username: "posteruser" });
			await createTestPost(user.id, "Post 1");
			await createTestPost(user.id, "Post 2");

			const result = await getUser("posteruser");

			expect(result.postCount).toBe(2);
		});

		it("returns isFollowing true when the requester follows the user", async () => {
			const target = await createTestUser({ username: "followeduser" });
			const viewer = await createTestUser();
			await createTestFollow(viewer.id, target.id);

			const result = await getUser("followeduser", viewer.id);

			expect(result.isFollowing).toBe(true);
		});

		it("returns isFollowing false when the requester does not follow the user", async () => {
			const target = await createTestUser({ username: "notfolloweduser" });
			const viewer = await createTestUser();

			const result = await getUser("notfolloweduser", viewer.id);

			expect(result.isFollowing).toBe(false);
		});

		it("throws for a non-existent username", async () => {
			await expect(getUser("doesnotexist")).rejects.toThrow("User not found");
		});
	});

	describe("updateProfile", () => {
		it("updates the display name", async () => {
			const user = await createTestUser({ username: "updateme" });

			await updateProfile({ userId: user.id, displayName: "Updated Name" });

			const updated = await getUser("updateme");
			expect(updated.displayName).toBe("Updated Name");
		});

		it("returns success when there is nothing to update", async () => {
			const user = await createTestUser();

			const result = await updateProfile({ userId: user.id });

			expect(result.success).toBe(true);
		});
	});
});
