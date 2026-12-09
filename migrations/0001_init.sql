-- Pointure : rapports partageables (sans les photos) et quotas journaliers
CREATE TABLE reports (
  id          TEXT PRIMARY KEY,
  created_at  INTEGER NOT NULL,
  data        TEXT NOT NULL
);
CREATE INDEX reports_created ON reports(created_at);

CREATE TABLE usage (
  day    TEXT NOT NULL,     -- AAAA-MM-JJ
  key    TEXT NOT NULL,     -- empreinte de la connexion du jour, ou « * » pour le total
  count  INTEGER NOT NULL,
  PRIMARY KEY (day, key)
);
