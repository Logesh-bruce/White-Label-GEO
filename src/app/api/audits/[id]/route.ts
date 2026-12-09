import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { audits } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const orgSession = await requireOrgSession(request);
  if (!orgSession.ok) {
    return Response.json(
      { error: orgSession.error },
      { status: orgSession.status }
    );
  }

  const { id } = await params;

  const [audit] = await db
    .select()
    .from(audits)
    .where(and(eq(audits.id, id), eq(audits.orgId, orgSession.org.id)))
    .limit(1);

  if (!audit) {
    return Response.json({ error: "Audit not found" }, { status: 404 });
  }

  return Response.json({ audit }, { status: 200 });
}
