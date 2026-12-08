-- Dijalankan otomatis oleh image postgres SATU KALI, saat volume data masih kosong.

CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username      TEXT        NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,30}$'),
    password_hash TEXT        NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "Budi" dan "budi" dianggap username yang sama.
CREATE UNIQUE INDEX users_username_lower_key ON users (lower(username));

-- Tabel sesi login untuk connect-pg-simple.
-- Sesi disimpan di database (bukan di memori container) supaya web1 dan web2
-- sama-sama tahu siapa yang sedang login, ke mana pun load balancer mengarahkan request.
CREATE TABLE "session" (
    "sid"    VARCHAR      NOT NULL COLLATE "default" PRIMARY KEY,
    "sess"   JSON         NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL
);

CREATE INDEX "IDX_session_expire" ON "session" ("expire");
