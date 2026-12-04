-- SUPERSEDED REVIEW PROPOSAL — DO NOT APPLY.
-- The original proposal accepted caller-supplied unit cost and did not bind a
-- receipt to a purchase-order line or enforce remaining ordered quantity.
-- Use P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql as the replacement proposal.
-- This file is retained for audit/history; it only keeps the legacy RPC closed.

REVOKE ALL ON FUNCTION public.receive_purchase_stock_backend(
  character varying, character varying, uuid, character varying,
  character varying, character varying, uuid, numeric, numeric
) FROM PUBLIC, anon, authenticated, service_role;