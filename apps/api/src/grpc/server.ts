import {
	AdminService,
	AuthService,
	BookmarksService,
	CommentsService,
	FeedService,
	FollowsService,
	LikesService,
	NotificationsService,
	PostsService,
	SearchService,
	UsersService,
} from "@chirp/proto";
import { Server, ServerCredentials } from "@grpc/grpc-js";
import { adaptService } from "@protobuf-ts/grpc-backend";
import { withTracing } from "../middleware/logger";
import { adminHandler } from "./handlers/admin.handler";
import { authHandler } from "./handlers/auth.handler";
import { bookmarksHandler } from "./handlers/bookmarks.handler";
import { commentsHandler } from "./handlers/comments.handler";
import { feedHandler } from "./handlers/feed.handler";
import { followsHandler } from "./handlers/follows.handler";
import { likesHandler } from "./handlers/likes.handler";
import { notificationsHandler } from "./handlers/notifications.handler";
import { postsHandler } from "./handlers/posts.handler";
import { searchHandler } from "./handlers/search.handler";
import { usersHandler } from "./handlers/users.handler";

export function startGrpcServer(port: number): Promise<Server> {
	const server = new Server();

	// Register all service handlers wrapped with per-request tracing and structured logging.
	// withTracing generates a traceId per call and emits JSON logs for start/end/error.
	// Handler files are not modified — the wrapper is applied here at registration time only.
	server.addService(...adaptService(AuthService, withTracing(authHandler, "AuthService")));
	server.addService(...adaptService(PostsService, withTracing(postsHandler, "PostsService")));
	server.addService(...adaptService(CommentsService, withTracing(commentsHandler, "CommentsService")));
	server.addService(...adaptService(LikesService, withTracing(likesHandler, "LikesService")));
	server.addService(...adaptService(FollowsService, withTracing(followsHandler, "FollowsService")));
	server.addService(...adaptService(FeedService, withTracing(feedHandler, "FeedService")));
	server.addService(...adaptService(SearchService, withTracing(searchHandler, "SearchService")));
	server.addService(...adaptService(UsersService, withTracing(usersHandler, "UsersService")));
	server.addService(...adaptService(AdminService, withTracing(adminHandler, "AdminService")));
	server.addService(...adaptService(NotificationsService, withTracing(notificationsHandler, "NotificationsService")));
	server.addService(...adaptService(BookmarksService, withTracing(bookmarksHandler, "BookmarksService")));

	return new Promise((resolve, reject) => {
		server.bindAsync(`0.0.0.0:${port}`, ServerCredentials.createInsecure(), (error, boundPort) => {
			if (error) {
				console.error("Failed to bind gRPC server:", error);
				reject(error);
				return;
			}
			console.log(`   gRPC server bound to port ${boundPort}`);
			resolve(server);
		});
	});
}
