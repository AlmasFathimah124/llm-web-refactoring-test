import { describe, expect, it } from "vitest";
import {
	createTestComment,
	createTestFollow,
	createTestLike,
	createTestPost,
	createTestUser,
} from "../../tests/helpers";
import { getExploreFeed, getHomeFeed } from "./feed.service";

describe("FeedService", () => {
	describe("getHomeFeed", () => {
		it("includes the user's own posts", async () => {
			const user = await createTestUser();
			await createTestPost(user.id, "My own post");

			const feed = await getHomeFeed(user.id);

			expect(feed).toHaveLength(1);
			expect(feed[0].content).toBe("My own post");
		});

		it("includes posts from followed users", async () => {
			const viewer = await createTestUser();
			const author = await createTestUser();
			await createTestFollow(viewer.id, author.id);
			await createTestPost(author.id, "Followed post");

			const feed = await getHomeFeed(viewer.id);

			expect(feed.some((p) => p.content === "Followed post")).toBe(true);
		});

		it("excludes posts from users the viewer does not follow", async () => {
			const viewer = await createTestUser();
			const stranger = await createTestUser();
			await createTestPost(stranger.id, "Stranger post");

			const feed = await getHomeFeed(viewer.id);

			expect(feed).toHaveLength(0);
		});

		it("returns correct likeCount and commentCount", async () => {
			const user = await createTestUser();
			const liker = await createTestUser();
			const postId = await createTestPost(user.id, "Counted post");
			await createTestLike(liker.id, postId);
			await createTestComment(postId, liker.id, "A comment");

			const feed = await getHomeFeed(user.id);

			expect(feed[0].likeCount).toBe(1);
			expect(feed[0].commentCount).toBe(1);
		});

		it("returns isLiked as boolean true when the viewer liked the post", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Liked post");
			await createTestLike(user.id, postId);

			const feed = await getHomeFeed(user.id);

			expect(feed[0].isLiked).toBe(true);
		});

		it("returns isLiked as boolean false when the viewer has not liked the post", async () => {
			const user = await createTestUser();
			await createTestPost(user.id, "Unliked post");

			const feed = await getHomeFeed(user.id);

			expect(feed[0].isLiked).toBe(false);
		});

		it("respects limit and offset", async () => {
			const user = await createTestUser();
			await createTestPost(user.id, "Post 1");
			await createTestPost(user.id, "Post 2");
			await createTestPost(user.id, "Post 3");

			const page1 = await getHomeFeed(user.id, { limit: 2 });
			const page2 = await getHomeFeed(user.id, { limit: 2, offset: 2 });

			expect(page1).toHaveLength(2);
			expect(page2).toHaveLength(1);
		});
	});

	describe("getExploreFeed", () => {
		it("returns posts from all users", async () => {
			const user1 = await createTestUser();
			const user2 = await createTestUser();
			await createTestPost(user1.id, "Post from user1");
			await createTestPost(user2.id, "Post from user2");

			const feed = await getExploreFeed();

			expect(feed.length).toBeGreaterThanOrEqual(2);
		});

		it("returns isLiked false when no userId provided", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "Any post");
			await createTestLike(user.id, postId);

			const feed = await getExploreFeed();

			const post = feed.find((p) => p.id === postId);
			expect(post?.isLiked).toBe(false);
		});

		it("returns isLiked true for the authenticated user's liked posts", async () => {
			const user = await createTestUser();
			const postId = await createTestPost(user.id, "My liked post");
			await createTestLike(user.id, postId);

			const feed = await getExploreFeed({ userId: user.id });

			const post = feed.find((p) => p.id === postId);
			expect(post?.isLiked).toBe(true);
		});
	});
});
