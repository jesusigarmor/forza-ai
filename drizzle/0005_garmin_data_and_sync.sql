CREATE TABLE "activity" (
	"id" bigint PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"sport" text NOT NULL,
	"type_key" text,
	"name" text,
	"start_time" timestamp with time zone NOT NULL,
	"local_date" date NOT NULL,
	"distance_m" real,
	"duration_s" real,
	"moving_s" real,
	"elevation_gain_m" real,
	"avg_hr" real,
	"max_hr" real,
	"calories" real,
	"avg_speed_ms" real,
	"avg_power" real,
	"training_load" real,
	"aerobic_te" real,
	"anaerobic_te" real,
	"vo2max" real,
	"hr_zone_seconds" jsonb,
	"raw" jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_summary" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"steps" integer,
	"resting_hr" integer,
	"min_hr" integer,
	"max_hr" integer,
	"avg_stress" integer,
	"body_battery_high" integer,
	"body_battery_low" integer,
	"body_battery_charged" integer,
	"body_battery_drained" integer,
	"intensity_moderate" integer,
	"intensity_vigorous" integer,
	"calories_total" real,
	"calories_active" real,
	"respiration_avg" real,
	"spo2_avg" real,
	"raw" jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_summary_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "hr_zones" (
	"user_id" text PRIMARY KEY NOT NULL,
	"zones" jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hrv" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"last_night_avg" integer,
	"last_night_5min_high" integer,
	"weekly_avg" integer,
	"baseline_low" integer,
	"baseline_high" integer,
	"status" text,
	"raw" jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hrv_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "sleep" (
	"user_id" text NOT NULL,
	"night" date NOT NULL,
	"sleep_s" integer,
	"deep_s" integer,
	"light_s" integer,
	"rem_s" integer,
	"awake_s" integer,
	"score" integer,
	"avg_hr" real,
	"avg_spo2" real,
	"avg_respiration" real,
	"avg_stress" real,
	"raw" jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sleep_user_id_night_pk" PRIMARY KEY("user_id","night")
);
--> statement-breakpoint
CREATE TABLE "sync_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"plan" jsonb NOT NULL,
	"chunks_done" integer DEFAULT 0 NOT NULL,
	"items_synced" integer DEFAULT 0 NOT NULL,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sync_state" (
	"user_id" text NOT NULL,
	"data_type" text NOT NULL,
	"oldest_date" date,
	"newest_date" date,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_state_user_id_data_type_pk" PRIMARY KEY("user_id","data_type")
);
--> statement-breakpoint
CREATE TABLE "vo2max" (
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"generic" real,
	"cycling" real,
	"raw" jsonb NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vo2max_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "connection" ADD COLUMN "history_days" integer DEFAULT 365 NOT NULL;--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_summary" ADD CONSTRAINT "daily_summary_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_zones" ADD CONSTRAINT "hr_zones_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hrv" ADD CONSTRAINT "hrv_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleep" ADD CONSTRAINT "sleep_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_run" ADD CONSTRAINT "sync_run_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_state" ADD CONSTRAINT "sync_state_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vo2max" ADD CONSTRAINT "vo2max_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_user_start_idx" ON "activity" USING btree ("user_id","start_time");--> statement-breakpoint
CREATE INDEX "sync_run_user_started_idx" ON "sync_run" USING btree ("user_id","started_at");