-- Enable Row-Level Security (RLS) on all public tables.
-- The Next.js backend connects via Drizzle (postgres role) and supabaseAdmin (service_role),
-- both of which bypass RLS. Enabling RLS blocks direct PostgREST access via the public anon key.

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcast_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dietary_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Minimal SELECT policies needed by src/middleware.ts (which uses the authenticated Supabase SSR client)
CREATE POLICY "Users can read their own hotel_users rows"
ON public.hotel_users
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can read their own hotel subscription status"
ON public.hotels
FOR SELECT
TO authenticated
USING (
  id IN (
    SELECT hotel_id FROM public.hotel_users WHERE user_id = auth.uid()
  )
);

-- Hotel-scoped SELECT policies for Supabase Realtime (orders, tables, service_requests)
CREATE POLICY "Hotel staff can read their hotel orders"
ON public.orders
FOR SELECT
TO authenticated
USING (
  hotel_id IN (
    SELECT hotel_id FROM public.hotel_users WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Hotel staff can read their hotel tables"
ON public.tables
FOR SELECT
TO authenticated
USING (
  hotel_id IN (
    SELECT hotel_id FROM public.hotel_users WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Hotel staff can read their hotel service requests"
ON public.service_requests
FOR SELECT
TO authenticated
USING (
  hotel_id IN (
    SELECT hotel_id FROM public.hotel_users WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Platform admins can read audit logs"
ON public.audit_logs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.hotel_users
    WHERE user_id = auth.uid() AND role = 'platform_admin'
  )
);
