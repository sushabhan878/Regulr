CREATE TABLE "bill_threads" (
  "order_id" uuid PRIMARY KEY REFERENCES "orders"("id") ON DELETE CASCADE,
  "recipient" text NOT NULL,
  "subject" text NOT NULL,
  "provider_id" text,
  "message_id" text
);
