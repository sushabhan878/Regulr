/** The platform console's activity log. */
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { auditLog, restaurants } from '@/db/schema';

export type AuditAction =
  | 'restaurant.create'
  | 'restaurant.suspend'
  | 'restaurant.reactivate'
  | 'restaurant.open'
  | 'owner.setup_link';

export async function audit(input: {
  actor: { id: string; email: string } | null;
  action: AuditAction;
  restaurantId?: string | null;
  detail?: Record<string, unknown>;
}): Promise<void> {
  await db.insert(auditLog).values({
    actorId: input.actor?.id ?? null,
    actorEmail: input.actor?.email ?? null,
    action: input.action,
    restaurantId: input.restaurantId ?? null,
    detail: input.detail ?? null,
  });
}

export type AuditEntry = {
  id: string;
  action: string;
  actorEmail: string | null;
  restaurantName: string | null;
  detail: Record<string, unknown> | null;
  createdAt: string;
};

export async function recentAudit(limit = 25): Promise<AuditEntry[]> {
  const rows = await db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      actorEmail: auditLog.actorEmail,
      restaurantName: restaurants.name,
      detail: auditLog.detail,
      createdAt: auditLog.createdAt,
    })
    .from(auditLog)
    .leftJoin(restaurants, eq(restaurants.id, auditLog.restaurantId))
    .orderBy(desc(auditLog.createdAt))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() }));
}
