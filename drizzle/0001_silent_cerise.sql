CREATE TYPE "public"."stripe_sync_status" AS ENUM('PENDING', 'SYNCED');--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "stripe_sync_status" "stripe_sync_status" DEFAULT 'PENDING' NOT NULL;