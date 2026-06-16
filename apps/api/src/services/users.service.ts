import { eq, sql } from "drizzle-orm";
import { db, schema } from "../db";

const { users } = schema;

export interface UpdateProfileInput {
	userId: string;
	displayName?: string;
	bio?: string;
	avatarUrl?: string;
}

export async function getUser(username: string, requesterId?: string) {
	// Single query: correlated scalar subqueries replace the previous 4 sequential COUNT queries.
	// Column names inside the raw SQL must be snake_case (the actual SQLite column names).
	const user = await db
		.select({
			id: users.id,
			email: users.email,
			username: users.username,
			displayName: users.displayName,
			avatarUrl: users.avatarUrl,
			bio: users.bio,
			role: users.role,
			createdAt: users.createdAt,
			followerCount: sql<number>`(select count(*) from follows where following_id = users.id)`,
			followingCount: sql<number>`(select count(*) from follows where follower_id = users.id)`,
			postCount: sql<number>`(select count(*) from posts where author_id = users.id)`,
			isFollowing:
				requesterId
					? sql<number>`(select count(*) from follows where follower_id = ${requesterId} and following_id = users.id)`
					: sql<number>`0`,
		})
		.from(users)
		.where(eq(users.username, username))
		.get();

	if (!user) {
		throw new Error("User not found");
	}

	return {
		...user,
		followerCount: user.followerCount || 0,
		followingCount: user.followingCount || 0,
		postCount: user.postCount || 0,
		isFollowing: Boolean(user.isFollowing),
	};
}

export async function updateProfile(input: UpdateProfileInput) {
	const updateData: Record<string, string> = {};

	if (input.displayName !== undefined) {
		updateData.displayName = input.displayName;
	}

	if (input.bio !== undefined) {
		updateData.bio = input.bio;
	}

	if (input.avatarUrl !== undefined) {
		updateData.avatarUrl = input.avatarUrl;
	}

	if (Object.keys(updateData).length === 0) {
		return { success: true };
	}

	await db
		.update(users)
		.set({
			...updateData,
			updatedAt: new Date(),
		})
		.where(eq(users.id, input.userId));

	return { success: true };
}
