-- Perangkat yang boleh membuka ProDesk (laptop, PC AIO, HP).
-- Token asli tidak disimpan, hanya hash SHA-256-nya.
CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen INTEGER
);

-- Seluruh data ProDesk (tugas, acara, buku, catatan) dalam satu dokumen JSON.
-- version naik setiap kali disimpan, supaya dua perangkat tidak saling menimpa.
CREATE TABLE app_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO app_state (id, data, version, updated_at) VALUES (1, '{}', 0, 0);
