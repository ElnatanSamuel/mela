-- Phase 7: Add parent_id to hotels for branch hierarchy
ALTER TABLE "hotels" ADD COLUMN IF NOT EXISTS "parent_id" uuid;

DO $$ BEGIN
  ALTER TABLE "hotels" ADD CONSTRAINT "hotels_parent_id_hotels_id_fk"
    FOREIGN KEY ("parent_id") REFERENCES "public"."hotels"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
