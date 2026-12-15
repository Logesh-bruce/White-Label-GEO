import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { citationTargets } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";

const updateTargetSchema = z
  .object({
    outreachStatus: z
      .enum(["to_pitch", "pitched", "listed", "ignored"])
      .optional(),
    pitchSubject: z
      .string()
      .trim()
      .min(1, "pitchSubject cannot be empty")
      .max(300, "pitchSubject must be at most 300 characters")
      .optional(),
    pitchBody: z
      .string()
      .trim()
      .min(1, "pitchBody cannot be empty")
      .max(5000, "pitchBody must be at most 5000 characters")
      .optional(),
    contactHint: z
      .string()
      .trim()
      .max(300, "contactHint must be at most 300 characters")
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      data.outreachStatus !== undefined ||
      data.pitchSubject !== undefined ||
      data.pitchBody !== undefined ||
      data.contactHint !== undefined,
    { message: "At least one updatable field must be provided" }
  );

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

    const { id } = await params;
    if (!id || id.length > 128) {
      return Response.json({ error: "Invalid target ID" }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = updateTargetSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const updateFields: Partial<typeof citationTargets.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (parsed.data.outreachStatus !== undefined) {
      updateFields.outreachStatus = parsed.data.outreachStatus;
    }
    if (parsed.data.pitchSubject !== undefined) {
      updateFields.pitchSubject = parsed.data.pitchSubject;
    }
    if (parsed.data.pitchBody !== undefined) {
      updateFields.pitchBody = parsed.data.pitchBody;
    }
    if (parsed.data.contactHint !== undefined) {
      updateFields.contactHint = parsed.data.contactHint;
    }

    const [updated] = await db
      .update(citationTargets)
      .set(updateFields)
      .where(
        and(
          eq(citationTargets.id, id),
          eq(citationTargets.organizationId, orgSession.org.id)
        )
      )
      .returning();

    if (!updated) {
      return Response.json(
        { error: "Citation target not found" },
        { status: 404 }
      );
    }

    return Response.json({ target: updated }, { status: 200 });
  } catch (err) {
    console.error("[api/citations/targets/[id]] PATCH error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
