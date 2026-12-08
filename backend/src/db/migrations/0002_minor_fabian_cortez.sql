CREATE TYPE "public"."comment_status" AS ENUM('published', 'pending', 'rejected');--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "comment_status" "comment_status" DEFAULT 'published' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "moderation_reason" text;