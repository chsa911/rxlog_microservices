-- db/init/01_schema.sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- books
CREATE TABLE IF NOT EXISTS books (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  author TEXT NOT NULL,
  width NUMERIC(5,1) NOT NULL,
  height NUMERIC(5,1) NOT NULL,
  publisher TEXT NOT NULL,
  pages INTEGER NOT NULL CHECK (pages >= 1 AND pages <= 9999),
  title_keywords JSONB NOT NULL, -- [{word, position}...]
  barcode TEXT UNIQUE,
  reading_status TEXT NOT NULL DEFAULT 'inProgress' CHECK (reading_status IN ('inProgress','finished','abandoned')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  registration_date TIMESTAMP NOT NULL DEFAULT NOW(),
  reading_status_changed_at TIMESTAMP NULL,
  featured_at TIMESTAMP NULL,
  barcode_release_due TIMESTAMP NULL,
  barcode_released_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS books_is_featured_idx ON books(is_featured);
CREATE INDEX IF NOT EXISTS books_reading_status_idx ON books(reading_status);

-- available barcodes pool
CREATE TABLE IF NOT EXISTS available_barcodes (
  barcode TEXT PRIMARY KEY,
  rank INTEGER NOT NULL DEFAULT 0
);

-- size rules
-- bands is an array of JSON objects with shape: { condition: 'lt' | 'gt' | 'eq', value?: number, values?: number[], prefix: string }
CREATE TABLE IF NOT EXISTS size_rules (
  id SERIAL PRIMARY KEY,
  min_b NUMERIC(5,1),
  max_b NUMERIC(5,1),
  min_inc BOOLEAN NOT NULL DEFAULT TRUE,
  max_inc BOOLEAN NOT NULL DEFAULT TRUE,
  bands JSONB NOT NULL
);
