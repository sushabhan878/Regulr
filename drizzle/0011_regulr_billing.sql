CREATE TABLE regulr_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES restaurants(id),
  merchant_id text NOT NULL,
  plan text NOT NULL CHECK (plan IN ('monthly','lifetime')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  lifetime_slot smallint CHECK (lifetime_slot BETWEEN 1 AND 50),
  CHECK ((plan = 'lifetime') = (lifetime_slot IS NOT NULL)),
  payment_id text UNIQUE,
  status text NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  valid_until timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX regulr_open_invoice ON regulr_invoices (restaurant_id)
  WHERE status IN ('PENDING','OBSERVED_SUCCESS','MANUAL_REVIEW');
--> statement-breakpoint
CREATE UNIQUE INDEX regulr_lifetime_slot ON regulr_invoices (lifetime_slot)
  WHERE status NOT IN ('FAILED','EXPIRED','CANCELLED');
--> statement-breakpoint
CREATE INDEX regulr_invoice_history ON regulr_invoices (restaurant_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE regulr_deliveries (
  id uuid PRIMARY KEY,
  invoice_id uuid NOT NULL REFERENCES regulr_invoices(id),
  event text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
