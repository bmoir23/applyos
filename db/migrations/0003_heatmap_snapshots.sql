CREATE TABLE "heatmap_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(160) NOT NULL,
	"params_json" jsonb NOT NULL,
	"matrix_json" jsonb NOT NULL,
	"takeaways_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "heatmap_snapshots_slug_unique" UNIQUE("slug")
);
