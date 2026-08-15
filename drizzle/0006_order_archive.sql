-- Add isArchived to orders
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "is_archived" boolean DEFAULT false NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_orders_archived" ON "orders" USING btree ("is_archived");
