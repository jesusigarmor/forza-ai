ALTER TABLE "coach_summary" ALTER COLUMN "focus" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "coach_summary" ADD COLUMN "status" text;--> statement-breakpoint
ALTER TABLE "coach_summary" ADD COLUMN "next_days" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "coach_summary" ADD COLUMN "watch" text;