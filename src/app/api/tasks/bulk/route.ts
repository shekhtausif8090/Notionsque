import { NextRequest } from "next/server";
import { eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import {
  bulkCreateSchema,
  bulkDeleteSchema,
  bulkUpdateSchema,
} from "@/lib/api/validators";
import {
  apiError,
  apiOk,
  apiZodError,
  parseJson,
} from "@/lib/api/response";
import { serializeTask } from "@/lib/api/serialize";
import { toDbPriority, toDbStatus } from "@/lib/api/mappers";

// POST /api/tasks/bulk
export async function POST(req: NextRequest) {
  const body = await parseJson(req);
  if (body === null) return apiError("Invalid JSON body");
  const parsed = bulkCreateSchema.safeParse(body);
  if (!parsed.success) return apiZodError(parsed.error);

  try {
    const inputs = parsed.data.tasks;
    const offsets = new Map<string, number>();
    const values = inputs.map((task) => {
      const priority = toDbPriority(task.priority);
      const offset = offsets.get(priority) ?? 0;
      offsets.set(priority, offset + 1);
      return {
        title: task.title,
        description: task.description,
        status: toDbStatus(task.status),
        priority,
        customFields: task.customFields,
        position: sql`(
          SELECT COALESCE(MAX(${tasks.position}), -1) + ${offset + 1}
          FROM ${tasks}
          WHERE ${tasks.priority} = ${priority}
        )`,
      };
    });

    const inserted = await db.insert(tasks).values(values).returning();
    return apiOk(inserted.map(serializeTask), 201);
  } catch (err) {
    console.error("POST /api/tasks/bulk", err);
    return apiError("Failed to bulk create tasks", 500);
  }
}

// PATCH /api/tasks/bulk
export async function PATCH(req: NextRequest) {
  const body = await parseJson(req);
  if (body === null) return apiError("Invalid JSON body");
  const parsed = bulkUpdateSchema.safeParse(body);
  if (!parsed.success) return apiZodError(parsed.error);

  const { ids, patch } = parsed.data;

  try {
    if (patch.priority) {
      const dbPriority = toDbPriority(patch.priority);
      const base = sql`(
        SELECT COALESCE(MAX(${tasks.position}), -1)
        FROM ${tasks}
        WHERE ${tasks.priority} = ${dbPriority}
          AND ${notInArray(tasks.id, ids)}
      )`;

      const queries = ids.map((id, index) =>
        db
          .update(tasks)
          .set({
            priority: dbPriority,
            position: sql`${base} + ${index + 1}`,
            ...(patch.status && { status: toDbStatus(patch.status) }),
            updatedAt: new Date(),
          })
          .where(eq(tasks.id, id))
          .returning(),
      );

      const results = await db.batch(
        queries as [
          (typeof queries)[number],
          ...(typeof queries)[number][],
        ],
      );
      return apiOk(results.flat().map(serializeTask));
    }

    // status-only update
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.status) set.status = toDbStatus(patch.status);
    const rows = await db
      .update(tasks)
      .set(set)
      .where(inArray(tasks.id, ids))
      .returning();
    return apiOk(rows.map(serializeTask));
  } catch (err) {
    console.error("PATCH /api/tasks/bulk", err);
    return apiError("Failed to bulk update tasks", 500);
  }
}

// DELETE /api/tasks/bulk
export async function DELETE(req: NextRequest) {
  const body = await parseJson(req);
  if (body === null) return apiError("Invalid JSON body");
  const parsed = bulkDeleteSchema.safeParse(body);
  if (!parsed.success) return apiZodError(parsed.error);

  try {
    const rows = await db
      .delete(tasks)
      .where(inArray(tasks.id, parsed.data.ids))
      .returning({ id: tasks.id });
    return apiOk({ ok: true, deletedIds: rows.map((r) => r.id) });
  } catch (err) {
    console.error("DELETE /api/tasks/bulk", err);
    return apiError("Failed to bulk delete tasks", 500);
  }
}
