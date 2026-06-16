import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { generateId } from "./utils";

const { bookmarks, posts, users, likes, comments } = schema;

/**
 * Toggle bookmark for a post (create if not exists, delete if exists)
 */
export async function toggleBookmark(postId: string, userId: string) {
	// Verify post exists
	const post = await db.select().from(posts).where(eq(posts.id, postId)).get();

	if (!post) {
		throw new Error("Post not found");
	}

	// Check if already bookmarked
	const existingBookmark = await db
		.select()
		.from(bookmarks)
		.where(and(eq(bookmarks.postId, postId), eq(bookmarks.userId, userId)))
		.get();

	if (existingBookmark) {
		// Remove bookmark
		await db.delete(bookmarks).where(eq(bookmarks.id, existingBookmark.id));
		return { bookmarked: false };
	} else {
		// Add bookmark
		await db.insert(bookmarks).values({
			id: generateId(),
			postId,
			userId,
		});
		return { bookmarked: true };
	}
}

/**
 * Get bookmark status for a single post
 */
export async function getBookmarkStatus(postId: string, userId: string) {
	const bookmark = await db
		.select()
		.from(bookmarks)
		.where(and(eq(bookmarks.postId, postId), eq(bookmarks.userId, userId)))
		.get();

	return { bookmarked: !!bookmark };
}

/**
 * Get all bookmarked posts for a user with pagination
 */
export async function getBookmarkedPosts(
	userId: string,
	requesterId?: string,
	limit = 20,
	offset = 0,
) {
	// Single aggregated query: replaces the previous 1 + N×4 query pattern.
	// INNER JOIN posts drops bookmarks for deleted posts (same as the old null-filter).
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
			isLiked: requesterId
				? sql<number>`count(distinct case when ${likes.userId} = ${requesterId} then ${likes.id} end)`
				: sql<number>`0`,
		})
		.from(bookmarks)
		.innerJoin(posts, eq(bookmarks.postId, posts.id))
		.leftJoin(users, eq(posts.authorId, users.id))
		.leftJoin(likes, eq(likes.postId, posts.id))
		.leftJoin(comments, eq(comments.postId, posts.id))
		.where(eq(bookmarks.userId, userId))
		.groupBy(posts.id)
		.orderBy(desc(bookmarks.createdAt))
		.limit(limit)
		.offset(offset);

	return result.map((post) => ({ ...post, isLiked: Boolean(post.isLiked) }));
}
