import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { widgetLeads } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";

const updateLeadSchema = z.object({
  status: z.enum(["new", "contacted", "closed"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = updateLeadSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lead status" },
        { status: 400 }
      );
    }

    const { id } = await params;
    if (!id || id.length > 128) {
      return Response.json({ error: "Invalid lead ID" }, { status: 400 });
    }

    const [updated] = await db
      .update(widgetLeads)
      .set({ status: parsed.data.status })
      .where(
        and(eq(widgetLeads.id, id), eq(widgetLeads.orgId, orgSession.org.id))
      )
      .returning();

    if (!updated) {
      return Response.json({ error: "Lead not found" }, { status: 404 });
    }

    return Response.json({ lead: updated }, { status: 200 });
  } catch (err) {
    console.error("[api/leads/[id]] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
