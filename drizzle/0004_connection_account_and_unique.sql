DROP INDEX "connection_user_id_idx";--> statement-breakpoint
ALTER TABLE "connection" ADD COLUMN "account_name" text;--> statement-breakpoint
CREATE UNIQUE INDEX "connection_user_provider_idx" ON "connection" USING btree ("user_id","provider");