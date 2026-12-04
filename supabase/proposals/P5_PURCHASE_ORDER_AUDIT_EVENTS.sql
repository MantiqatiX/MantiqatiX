-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Apply before the P5 header, line/receiving, and read API proposals.
-- Append-only operational audit events for purchase-order lifecycle changes.
CREATE TABLE IF NOT EXISTS public.erp_purchase_order_events (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id character varying NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  branch_id character varying REFERENCES public.branches(id) ON DELETE RESTRICT,
  purchase_order_id character varying NOT NULL REFERENCES public.erp_purchase_orders(id) ON DELETE RESTRICT,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  event_type character varying NOT NULL,
  before_status character varying,
  after_status character varying,
  event_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT erp_purchase_order_events_type_check CHECK (
    event_type IN ('PO_CREATED','PO_LINE_ADDED','PO_SUBMITTED','PO_APPROVED','PO_RECEIVED')
  ),
  CONSTRAINT erp_purchase_order_events_data_check CHECK (jsonb_typeof(event_data) = 'object')
);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_order_events_scope
  ON public.erp_purchase_order_events (tenant_id, business_id, purchase_order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_order_events_type
  ON public.erp_purchase_order_events (business_id, event_type, created_at DESC);
ALTER TABLE public.erp_purchase_order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchase_order_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.erp_purchase_order_events FROM PUBLIC, anon, authenticated, service_role;
-- No direct INSERT/UPDATE/DELETE policies or grants. Only the trusted database
-- owner used by the SECURITY DEFINER RPCs appends events. Read access is via the
-- tenant-scoped PO detail RPC.
