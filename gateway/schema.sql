CREATE SCHEMA youpi_stage;
REVOKE ALL ON SCHEMA youpi_stage FROM PUBLIC;
CREATE TABLE youpi_stage.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant uuid NOT NULL,
  invoice uuid NOT NULL,
  paise integer NOT NULL CHECK (paise IN (149900,1999900)),
  metadata jsonb NOT NULL,
  return_url text NOT NULL,
  account text NOT NULL,
  reference text,
  state text NOT NULL DEFAULT 'INITIATED' CHECK (state IN ('INITIATED','OBSERVED_SUCCESS','RECONCILED','EXPIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
  observed_at timestamptz,
  settled_at timestamptz,
  UNIQUE(merchant,invoice),
  UNIQUE(account,reference)
);
CREATE INDEX due_sessions ON youpi_stage.sessions(expires_at) WHERE state='INITIATED';
CREATE TABLE youpi_stage.outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment uuid NOT NULL REFERENCES youpi_stage.sessions,
  outcome text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  due timestamptz NOT NULL DEFAULT now(),
  delivered timestamptz,
  UNIQUE(payment,outcome)
);
CREATE FUNCTION youpi_stage.enqueue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state <> OLD.state THEN
    INSERT INTO youpi_stage.outbox(payment,outcome) VALUES(NEW.id,NEW.state);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER enqueue AFTER UPDATE OF state ON youpi_stage.sessions
FOR EACH ROW EXECUTE FUNCTION youpi_stage.enqueue();
GRANT USAGE ON SCHEMA youpi_stage TO regulr_youpi_stage;
GRANT SELECT, INSERT, UPDATE (invoice,state,reference,observed_at,settled_at) ON youpi_stage.sessions TO regulr_youpi_stage;
GRANT SELECT, INSERT, UPDATE (attempts,due,delivered) ON youpi_stage.outbox TO regulr_youpi_stage;
