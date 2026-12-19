CREATE TABLE youpi_stage.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text UNIQUE NOT NULL,
  expires timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
  paired timestamptz,
  revoked timestamptz,
  last_seen timestamptz
);
GRANT SELECT, INSERT, UPDATE (paired,revoked,last_seen) ON youpi_stage.devices TO regulr_youpi_stage;
CREATE TABLE youpi_stage.receipts (
  delivery uuid PRIMARY KEY,
  payment uuid NOT NULL REFERENCES youpi_stage.sessions,
  outcome text NOT NULL,
  received timestamptz NOT NULL DEFAULT now(),
  UNIQUE(payment,outcome)
);
CREATE ROLE regulr_stage_receiver NOLOGIN NOINHERIT;
GRANT USAGE ON SCHEMA youpi_stage TO regulr_stage_receiver;
GRANT SELECT(id,invoice,merchant,paise) ON youpi_stage.sessions TO regulr_stage_receiver;
GRANT SELECT,INSERT ON youpi_stage.receipts TO regulr_stage_receiver;
GRANT SELECT ON youpi_stage.receipts TO regulr_youpi_stage;
