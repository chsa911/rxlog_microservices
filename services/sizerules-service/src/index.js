import express from 'express';
import morgan from 'morgan';
import helmet from 'helmet';
import cors from 'cors';
import pg from 'pg';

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

function inRange(w, r){
  const min = r.min_b, max = r.max_b;
  const minInc = r.min_inc, maxInc = r.max_inc;
  if (min !== null && min !== undefined) {
    if (minInc ? (w < min) : (w <= min)) return false;
  }
  if (max !== null && max !== undefined) {
    if (maxInc ? (w > max) : (w >= max)) return false;
  }
  return true;
}

function matchBand(h, band, tol=0.2){
  if (!band) return false;
  const cond = band.condition;
  if (cond === 'lt' && typeof band.value === 'number') return h < band.value + tol;
  if (cond === 'gt' && typeof band.value === 'number') return h > band.value - tol;
  if (cond === 'eq' && Array.isArray(band.values)) {
    return band.values.some(v => Math.abs(h - v) <= tol);
  }
  return false;
}

// GET /prefix?width=&height=
app.get('/prefix', async (req,res) => {
  const w = Math.round(Number(req.query.width) * 10) / 10;
  const h = Math.round(Number(req.query.height) * 10) / 10;
  if (!Number.isFinite(w) || !Number.isFinite(h)) return res.json({ prefix: null });

  const { rows } = await pool.query('SELECT * FROM size_rules');
  // prefer narrower width ranges
  const matches = rows.filter(r => inRange(w, r)).sort((a,b) => {
    const aSpan = (a.max_b ?? 1e9) - (a.min_b ?? -1e9);
    const bSpan = (b.max_b ?? 1e9) - (b.min_b ?? -1e9);
    return aSpan - bSpan;
  });

  for (const r of matches) {
    const bands = Array.isArray(r.bands) ? r.bands : r.bands?.bands || r.bands;
    const eqs = (bands || []).filter(b => b.condition === 'eq');
    const others = (bands || []).filter(b => b.condition !== 'eq');
    for (const b of eqs) if (matchBand(h, b)) return res.json({ prefix: b.prefix });
    for (const b of others) if (matchBand(h, b)) return res.json({ prefix: b.prefix });
  }

  // fallback: most populous series in pool
  const r2 = await pool.query("""
    SELECT LOWER(SPLIT_PART(barcode, '-', 1)) AS series, COUNT(*) c
    FROM available_barcodes GROUP BY 1 ORDER BY c DESC, series ASC LIMIT 1
  """);
  if (r2.rows.length) return res.json({ prefix: r2.rows[0].series });
  return res.json({ prefix: null });
});

app.get('/health', (_req,res) => res.send('ok'));
const PORT = Number(process.env.PORT || 4003);
app.listen(PORT, () => console.log(`sizerules-service listening on :${PORT}`));
