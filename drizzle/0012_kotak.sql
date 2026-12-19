CREATE TABLE regulr_observers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text UNIQUE NOT NULL,
  issued_by uuid NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
  paired_at timestamptz,
  revoked_at timestamptz
);
--> statement-breakpoint
CREATE TABLE regulr_proofs (
  device_id uuid NOT NULL REFERENCES regulr_observers(id),
  digest text NOT NULL,
  paise int NOT NULL CHECK (paise IN (100,149900,1999900)),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(device_id,digest)
);
--> statement-breakpoint
CREATE TABLE regulr_claims (
  invoice_id uuid PRIMARY KEY REFERENCES regulr_invoices(id),
  reference_hash text NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid,
  bank_time timestamptz,
  approved_at timestamptz
);
--> statement-breakpoint
CREATE UNIQUE INDEX regulr_settled_reference ON regulr_claims(reference_hash) WHERE approved_at IS NOT NULL;
