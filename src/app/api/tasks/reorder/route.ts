import { NextRequest } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { reorderSchema } from "@/lib/api/validators";
import {
  apiError,
  apiOk,
  apiZodError,
  parseJson,
} from "@/lib/api/response";
import { toDbPriority } from "@/lib/api/mappers";

// PATCH /api/tasks/reorder
// Body: { priority, orderedIds[] }
// Single CASE UPDATE — atomic per Postgres statement.
export async function PATCH(req: NextRequest) {
  const body = await parseJson(req);
  if (body === null) return apiError("Invalid JSON body");
  const parsed = reorderSchema.safeParse(body);
  if (!parsed.success) return apiZodError(parsed.error);

  const { priority, orderedIds } = parsed.data;
  const dbPriority = toDbPriority(priority);

  try {
    const cases = orderedIds.map(
      (id, idx) => sql`WHEN ${tasks.id} = ${id} THEN ${idx}::int`,
    );

    await db
      .update(tasks)
      .set({
        position: sql`CASE ${sql.join(cases, sql` `)} END`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tasks.priority, dbPriority),
          inArray(tasks.id, orderedIds),
        ),
      );

    return apiOk({ ok: true, count: orderedIds.length });
  } catch (err) {
    console.error("PATCH /api/tasks/reorder", err);
    return apiError("Failed to reorder tasks", 500);
  }
}
