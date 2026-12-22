ALTER TABLE "orders" ADD COLUMN "offer_snapshot" jsonb;
--> statement-breakpoint
UPDATE "orders" o SET "offer_snapshot" = jsonb_build_object(
  'id', f.id, 'title', f.title, 'type', f.type, 'value', f.value
) FROM "offers" f WHERE o.offer_id = f.id AND o.restaurant_id = f.restaurant_id
  AND o.created_at >= now() - interval '3 hours' AND o.status <> 'cancelled';
