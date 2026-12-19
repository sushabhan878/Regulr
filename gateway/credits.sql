CREATE TABLE youpi_stage.credits (
  device uuid NOT NULL REFERENCES youpi_stage.devices(id),
  digest text NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$'),
  paise integer NOT NULL CHECK (paise IN (100,149900,1999900)),
  simulated boolean NOT NULL,
  received timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(device,digest)
);
GRANT SELECT,INSERT,DELETE ON youpi_stage.credits TO regulr_youpi_stage;
