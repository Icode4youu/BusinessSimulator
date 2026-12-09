CREATE TABLE "chat_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"role" text NOT NULL,
	"author" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"join_code" text NOT NULL,
	"store_name" text NOT NULL,
	"scenario_key" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"day" integer DEFAULT 1 NOT NULL,
	"cash" integer NOT NULL,
	"initial_capital" integer NOT NULL,
	"total_revenue" integer DEFAULT 0 NOT NULL,
	"total_cogs" integer DEFAULT 0 NOT NULL,
	"total_opex" integer DEFAULT 0 NOT NULL,
	"satisfaction" real DEFAULT 75 NOT NULL,
	"staff" integer DEFAULT 0 NOT NULL,
	"aisles" integer DEFAULT 1 NOT NULL,
	"pricing_strategy" text DEFAULT 'standard' NOT NULL,
	"shift_started_at" timestamp with time zone,
	"state" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_sessions_join_code_unique" UNIQUE("join_code")
);
--> statement-breakpoint
CREATE TABLE "ledger_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"day" integer NOT NULL,
	"kind" text NOT NULL,
	"role" text NOT NULL,
	"description" text NOT NULL,
	"cash_delta" integer DEFAULT 0 NOT NULL,
	"satisfaction_delta" real DEFAULT 0 NOT NULL,
	"cash_after" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "receipts" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"receipt_no" text NOT NULL,
	"customer_name" text NOT NULL,
	"items" jsonb NOT NULL,
	"total" integer NOT NULL,
	"cogs" integer NOT NULL,
	"profit" integer NOT NULL,
	"served_by" text NOT NULL,
	"day" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "results" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"store_name" text NOT NULL,
	"scenario_key" text NOT NULL,
	"success" boolean NOT NULL,
	"final_cash" integer NOT NULL,
	"net_profit" integer NOT NULL,
	"satisfaction" real NOT NULL,
	"customers_served" integer NOT NULL,
	"score" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "results" ADD CONSTRAINT "results_session_id_game_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."game_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_session_idx" ON "chat_messages" USING btree ("session_id","id");--> statement-breakpoint
CREATE INDEX "game_sessions_updated_idx" ON "game_sessions" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "ledger_session_idx" ON "ledger_entries" USING btree ("session_id","id");--> statement-breakpoint
CREATE INDEX "receipts_session_idx" ON "receipts" USING btree ("session_id","id");--> statement-breakpoint
CREATE INDEX "results_score_idx" ON "results" USING btree ("score");