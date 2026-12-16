ALTER TABLE "customers" ALTER COLUMN "marketing_consent" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "checkout_key" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "checkout_fingerprint" text;--> statement-breakpoint
CREATE UNIQUE INDEX "orders_checkout_key" ON "orders" USING btree ("restaurant_id","customer_id","checkout_key");