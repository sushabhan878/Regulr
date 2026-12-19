CREATE TABLE regulr_onboarding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  access_hash text UNIQUE NOT NULL,
  email text NOT NULL,
  details jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  mailed_at timestamptz
);
--> statement-breakpoint
CREATE INDEX regulr_onboarding_email ON regulr_onboarding(email,created_at);
--> statement-breakpoint
ALTER TABLE regulr_invoices ADD COLUMN onboarding_id uuid UNIQUE REFERENCES regulr_onboarding(id),
  ALTER COLUMN restaurant_id DROP NOT NULL,
  ADD CONSTRAINT regulr_invoice_subject CHECK (restaurant_id IS NOT NULL OR onboarding_id IS NOT NULL);
--> statement-breakpoint
ALTER TABLE regulr_observers ADD COLUMN auto_seen timestamptz, ADD COLUMN auto_on boolean NOT NULL DEFAULT false,
  ADD COLUMN auto_stamp bigint NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE regulr_invoices ADD COLUMN auto_device uuid REFERENCES regulr_observers(id);
--> statement-breakpoint
CREATE UNIQUE INDEX regulr_unique_auto_amount ON regulr_invoices(amount_paise)
 WHERE auto_device IS NOT NULL AND status='PENDING';
--> statement-breakpoint
CREATE INDEX regulr_auto_history ON regulr_invoices(created_at,amount_paise) WHERE auto_device IS NOT NULL;
--> statement-breakpoint
ALTER TABLE regulr_proofs DROP CONSTRAINT regulr_proofs_paise_check,
 ADD CONSTRAINT regulr_proofs_paise_check CHECK (paise=100 OR paise BETWEEN 149801 AND 149900 OR paise BETWEEN 1999801 AND 1999900),
 ADD COLUMN invoice_id uuid UNIQUE REFERENCES regulr_invoices(id);
