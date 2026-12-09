-- Historia rozmów (czat) dla zapytań do firm.
--
-- Dotychczas tabela `inquiries` przechowywała wyłącznie treść pierwszego
-- zapytania oraz jedną odpowiedź tekstową (`reply_text`). Tabela
-- `inquiry_messages` zamienia każde zapytanie w pełny, zapisywany wątek czatu
-- między klientem a firmą.

CREATE TABLE IF NOT EXISTS "inquiry_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "inquiry_id" uuid NOT NULL REFERENCES "inquiries"("id") ON DELETE CASCADE,
  "sender_user_id" uuid NOT NULL REFERENCES "users"("id"),
  "from_company" boolean NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "inquiry_messages_inquiry_created_idx"
  ON "inquiry_messages" ("inquiry_id", "created_at" ASC);--> statement-breakpoint

-- Przeniesienie istniejących zapytań i odpowiedzi do historii czatu.
INSERT INTO "inquiry_messages" ("inquiry_id", "sender_user_id", "from_company", "body", "created_at")
SELECT "id", "sender_user_id", false, "message", "created_at"
FROM "inquiries";--> statement-breakpoint

INSERT INTO "inquiry_messages" ("inquiry_id", "sender_user_id", "from_company", "body", "created_at")
SELECT i."id", c."owner_user_id", true, i."reply_text", COALESCE(i."replied_at", i."updated_at")
FROM "inquiries" i
INNER JOIN "companies" c ON c."id" = i."company_id"
WHERE i."reply_text" IS NOT NULL;--> statement-breakpoint

-- Zasada z migracji 0020: każda tabela ma RLS bez polityk.
ALTER TABLE "inquiry_messages" ENABLE ROW LEVEL SECURITY;
