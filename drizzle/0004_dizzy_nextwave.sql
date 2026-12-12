CREATE TYPE "public"."website_mode" AS ENUM('none', 'external', 'hosted');--> statement-breakpoint
ALTER TYPE "public"."surface" ADD VALUE 'site';--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "website_mode" "website_mode" DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "website_url" text;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "website_template" text;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "website_content" jsonb;