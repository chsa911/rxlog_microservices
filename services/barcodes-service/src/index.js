import express from 'express';
import morgan from 'morgan';
import helmet from 'helmet';
import cors from 'cors';
import pg from 'pg';
import fetch from 'node-fetch';

const app = express();
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());
app.use(cors({ origin: (process.env.CORS_ORIGIN||'').split(',').filter(Boolean) || true }));

const pool = new pg.Pool({
  user: process.env.POSTGRES_USER || 'rxlog',
  password: process.env.POSTGRES_PASSWORD || 'rxlog',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT || 5432),
  database: process.env.POSTGRES_DB || 'rxlog',
});

const SIZERULES = process.env.SIZERULES_SERVICE_URL || 'http://sizerules-service:4003';

// GET /preview-by-size?BookWidth=&BookHeight=
app.get('/preview-by-size', async (req,res) => {
  const w = Number(req.query.BookWidth);
  const h = Number(req.query.BookHeight);
  const r = await fetch(`${SIZERULES}/prefix?width=${encodeURIComponent(w)}&height=${encodeURIComponent(h)}`);
  const { prefix } = await r.json();
  if (!prefix) return res.json({ prefix: null, candidate: null });

  const { rows } = await pool.query(
    'SELECT barcode FROM available_barcodes WHERE LOWER(barcode) LIKE $1 || '-%' ORDER BY rank ASC, barcode ASC LIMIT 1',
    [prefix.toLowerCase()]
  );
  const candidate = rows[0] ? { Barcode: rows[0].barcode } : null;
  res.json({ prefix, candidate });
});

// POST /acquire  { prefix: 's' }  -> { barcode: 's-0001' }
app.post('/acquire', async (req,res) => {
  const prefix = String(req.body?.prefix || '').trim().toLowerCase();
  if (!prefix) return res.status(400).json({ message: 'prefix required' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pick = await client.query(
      'SELECT barcode FROM available_barcodes WHERE LOWER(barcode) LIKE $1 || '-%' ORDER BY rank ASC, barcode ASC LIMIT 1 FOR UPDATE SKIP LOCKED',
      [prefix]
    );
    if (!pick.rows.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'No available barcode for prefix' });
    }
    const code = pick.rows[0].barcode;
    await client.query('DELETE FROM available_barcodes WHERE barcode = $1', [code]);
    await client.query('COMMIT');
    return res.json({ barcode: code });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    return res.status(500).json({ message: 'acquire failed' });
  } finally {
    client.release();
  }
});

app.get('/health', (_req,res) => res.send('ok'));
const PORT = Number(process.env.PORT || 4002);
app.listen(PORT, () => console.log(`barcodes-service listening on :${PORT}`));
