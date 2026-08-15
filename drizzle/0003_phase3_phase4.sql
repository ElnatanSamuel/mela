-- Phase 3: Add status_changed_at to tables
ALTER TABLE "tables" ADD COLUMN IF NOT EXISTS "status_changed_at" timestamp;

-- Phase 4: Add dietary_tag_ids to menu_items
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "dietary_tag_ids" text[];

-- Phase 4: Create dietary_tags table
CREATE TABLE IF NOT EXISTS "dietary_tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "hotel_id" uuid NOT NULL,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "icon" text,
  "color" text DEFAULT 'gray',
  "is_allergen" boolean DEFAULT false NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

DO $$ BEGIN
  ALTER TABLE "dietary_tags" ADD CONSTRAINT "dietary_tags_hotel_id_hotels_id_fk"
    FOREIGN KEY ("hotel_id") REFERENCES "public"."hotels"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "idx_dietary_tags_hotel" ON "dietary_tags" USING btree ("hotel_id");
