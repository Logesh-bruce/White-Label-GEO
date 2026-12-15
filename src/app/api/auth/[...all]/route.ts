import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth);

function isTransientDbConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message.toLowerCase();
  return (
    (error.name === "NeonDbError" && message.includes("error connecting to database")) ||
    message.includes("fetch failed") ||
    message.includes("connect timeout")
  );
}

async function runAuthHandler(
  fn: (request: Request) => Promise<Response>,
  request: Request
): Promise<Response> {
  try {
    return await fn(request);
  } catch (error) {
    if (isTransientDbConnectionError(error)) {
      console.error("[auth] Transient Neon database connection error:", error);
      return Response.json(
        {
          error:
            "Database connection timed out while reaching Neon. Please retry in a moment.",
        },
        { status: 503 }
      );
    }
    throw error;
  }
}

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL?.trim()) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/get-session")) {
      return Response.json(null, { status: 200 });
    }
    return Response.json(
      { error: "DATABASE_URL is not configured" },
      { status: 503 }
    );
  }
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.BETTER_AUTH_SECRET?.trim()
  ) {
    return Response.json(
      { error: "BETTER_AUTH_SECRET is not configured" },
      { status: 503 }
    );
  }
  return runAuthHandler(handler.GET, request);
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL?.trim()) {
    return Response.json(
      { error: "DATABASE_URL is not configured" },
      { status: 503 }
    );
  }
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.BETTER_AUTH_SECRET?.trim()
  ) {
    return Response.json(
      { error: "BETTER_AUTH_SECRET is not configured" },
      { status: 503 }
    );
  }
  return runAuthHandler(handler.POST, request);
}
