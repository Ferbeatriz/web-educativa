-- Taller de Escritura Creativa
-- Guarda las producciones de las alumnas (cuentos, poemas, cómics, mininovelas)
-- Aplicar con: npx wrangler d1 execute web-educativa-db --file=workers/api/schema-09-taller-escritura.sql --remote

CREATE TABLE IF NOT EXISTS producciones_alumna (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alumna_id INTEGER NOT NULL,
  genero TEXT NOT NULL CHECK(genero IN ('cuento','poema','comic','mininovela')),
  titulo TEXT,
  contenido TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'borrador' CHECK(estado IN ('borrador','terminado')),
  creada_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizada_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (alumna_id) REFERENCES alumnas(id)
);

CREATE INDEX IF NOT EXISTS idx_producciones_alumna ON producciones_alumna(alumna_id);
CREATE INDEX IF NOT EXISTS idx_producciones_genero ON producciones_alumna(genero);