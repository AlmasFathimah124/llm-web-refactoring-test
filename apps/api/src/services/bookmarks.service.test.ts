import { describe, expect, it } from "vitest";
import { createTestLike, createTestPost, createTestUser } from "../../tests/helpers";
import {
	getBookmarkedPosts,
	getBookmarkStatus,
	toggleBookmark,
} from "./bookmarks.service";

describe("BookmarksService", () => {
	describe("toggleBookmark", () => {
		it("creates a bookmark and returns bookmarked: true", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Post to bookmark");

			const result = await toggleBookmark(postId, user.id);

			expect(result.bookmarked).toBe(true);
		});

		it("removes an existing bookmark and returns bookmarked: false", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Post");

			await toggleBookmark(postId, user.id);
			const result = await toggleBookmark(postId, user.id);

			expect(result.bookmarked).toBe(false);
		});

		it("throws when the post does not exist", async () => {
			const user = await createTestUser();

			await expect(toggleBookmark("nonexistent-post-id", user.id)).rejects.toThrow("Post not found");
		});
	});

	describe("getBookmarkStatus", () => {
		it("returns bookmarked: true after bookmarking", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Post");
			await toggleBookmark(postId, user.id);

			const status = await getBookmarkStatus(postId, user.id);

			expect(status.bookmarked).toBe(true);
		});

		it("returns bookmarked: false when not bookmarked", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Post");

			const status = await getBookmarkStatus(postId, user.id);

			expect(status.bookmarked).toBe(false);
		});
	});

	describe("getBookmarkedPosts", () => {
		it("returns an empty array when the user has no bookmarks", async () => {
			const user = await createTestUser();

			const posts = await getBookmarkedPosts(user.id);

			expect(posts).toHaveLength(0);
		});

		it("returns bookmarked posts with required fields", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Bookmarked post");
			await toggleBookmark(postId, user.id);

			const posts = await getBookmarkedPosts(user.id);

			expect(posts).toHaveLength(1);
			expect(posts[0].id).toBe(postId);
			expect(posts[0].content).toBe("Bookmarked post");
			expect(typeof posts[0].likeCount).toBe("number");
			expect(typeof posts[0].commentCount).toBe("number");
			expect(typeof posts[0].isLiked).toBe("boolean");
		});

		it("returns correct likeCount and isLiked for the requester", async () => {
			const owner = await createTestUser();
			const liker = await createTestUser();
			const postId = await createTestPost(owner.id, "Post");
			await toggleBookmark(postId, owner.id);
			await createTestLike(liker.id, postId);

			const posts = await getBookmarkedPosts(owner.id, liker.id);

			expect(posts[0].likeCount).toBe(1);
			expect(posts[0].isLiked).toBe(true);
		});

		it("returns isLiked false when requester has not liked", async () => {
			const owner = await createTestUser();
			const viewer = await createTestUser();
			const postId = await createTestPost(owner.id, "Post");
			await toggleBookmark(postId, owner.id);

			const posts = await getBookmarkedPosts(owner.id, viewer.id);

			expect(posts[0].isLiked).toBe(false);
		});
	});
});
