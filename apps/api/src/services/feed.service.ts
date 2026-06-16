import { desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../db";

const { posts, users, likes, comments, follows } = schema;

interface FeedOptions {
	limit?: number;
	offset?: number;
	userId?: string;
}

export async function getHomeFeed(userId: string, options: FeedOptions = {}) {
	const limit = options.limit || 20;
	const offset = options.offset || 0;

	// Get users that the current user follows
	const following = await db
		.select({ followingId: follows.followingId })
		.from(follows)
		.where(eq(follows.followerId, userId));

	const followingIds = following.map((f) => f.followingId);

	// Include the user's own posts as well
	const userIds = [...followingIds, userId];

	if (userIds.length === 0) {
		return [];
	}

	// Single aggregated query: replaces the previous N×3 per-post count queries.
	// COUNT(DISTINCT ...) avoids overcounting from the likes×comments Cartesian product.
	const result = await db
		.select({
			id: posts.id,
			content: posts.content,
			createdAt: posts.createdAt,
			updatedAt: posts.updatedAt,
			author: {
				id: users.id,
				username: users.username,
				displayName: users.displayName,
				avatarUrl: users.avatarUrl,
			},
			likeCount: sql<number>`count(distinct ${likes.id})`,
			commentCount: sql<number>`count(distinct ${comments.id})`,
			isLiked: sql<number>`count(distinct case when ${likes.userId} = ${userId} then ${likes.id} end)`,
		})
		.from(posts)
		.leftJoin(users, eq(posts.authorId, users.id))
		.leftJoin(likes, eq(likes.postId, posts.id))
		.leftJoin(comments, eq(comments.postId, posts.id))
		.where(inArray(posts.authorId, userIds))
		.groupBy(posts.id)
		.orderBy(desc(posts.createdAt))
		.limit(limit)
		.offset(offset);

	return result.map((post) => ({ ...post, isLiked: Boolean(post.isLiked) }));
}

export async function getExploreFeed(options: FeedOptions = {}) {
	const limit = options.limit || 20;
	const offset = options.offset || 0;
	const userId = options.userId;

	// Single aggregated query: replaces the previous N×3 per-post count queries.
	const result = await db
		.select({
			id: posts.id,
			content: posts.content,
			createdAt: posts.createdAt,
			updatedAt: posts.updatedAt,
			author: {
				id: users.id,
				username: users.username,
				displayName: users.displayName,
				avatarUrl: users.avatarUrl,
			},
			likeCount: sql<number>`count(distinct ${likes.id})`,
			commentCount: sql<number>`count(distinct ${comments.id})`,
			isLiked: userId
				? sql<number>`count(distinct case when ${likes.userId} = ${userId} then ${likes.id} end)`
				: sql<number>`0`,
		})
		.from(posts)
		.leftJoin(users, eq(posts.authorId, users.id))
		.leftJoin(likes, eq(likes.postId, posts.id))
		.leftJoin(comments, eq(comments.postId, posts.id))
		.groupBy(posts.id)
		.orderBy(desc(posts.createdAt))
		.limit(limit)
		.offset(offset);

	return result.map((post) => ({ ...post, isLiked: Boolean(post.isLiked) }));
}
