-- Phase 6: Add subscription status + trial fields to hotels
ALTER TABLE "hotels" ADD COLUMN IF NOT EXISTS "subscription_status" text DEFAULT 'trialing' NOT NULL;
ALTER TABLE "hotels" ADD COLUMN IF NOT EXISTS "trial_started_at" timestamp;
ALTER TABLE "hotels" ADD COLUMN IF NOT EXISTS "current_period_start" timestamp;
ALTER TABLE "hotels" ADD COLUMN IF NOT EXISTS "current_period_end" timestamp;

-- Phase 6: Create subscription invoices table
CREATE TABLE IF NOT EXISTS "subscription_invoices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "hotel_id" uuid NOT NULL,
  "amount" numeric(12, 2) NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "description" text,
  "period_start" timestamp NOT NULL,
  "period_end" timestamp NOT NULL,
  "paid_at" timestamp,
  "payment_method" text,
  "payment_reference" text,
  "chapa_tx_ref" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

DO $$ BEGIN
  ALTER TABLE "subscription_invoices" ADD CONSTRAINT "subscription_invoices_hotel_id_hotels_id_fk"
    FOREIGN KEY ("hotel_id") REFERENCES "public"."hotels"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE INDEX IF NOT EXISTS "idx_subscription_invoices_hotel" ON "subscription_invoices" USING btree ("hotel_id");
CREATE INDEX IF NOT EXISTS "idx_subscription_invoices_status" ON "subscription_invoices" USING btree ("status");
