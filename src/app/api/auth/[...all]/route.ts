import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth);

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/get-session")) {
      return Response.json(null, { status: 200 });
    }
    return Response.json(
      { error: "DATABASE_URL is not configured" },
      { status: 503 }
    );
  }
  return handler.GET(request);
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) {
    return Response.json(
      { error: "DATABASE_URL is not configured" },
      { status: 503 }
    );
  }
  return handler.POST(request);
}
