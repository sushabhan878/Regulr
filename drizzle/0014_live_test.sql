ALTER TABLE regulr_invoices DROP CONSTRAINT regulr_invoices_plan_check,
  ADD CONSTRAINT regulr_invoices_plan_check CHECK (plan IN ('monthly','lifetime','test')),
  ADD CONSTRAINT regulr_test_amount CHECK ((plan='test')=(amount_paise=100)),
  ADD CONSTRAINT regulr_test_signup CHECK (plan<>'test' OR (onboarding_id IS NOT NULL AND auto_device IS NOT NULL AND valid_until IS NULL));
--> statement-breakpoint
CREATE TABLE regulr_live_tests (
  email_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
