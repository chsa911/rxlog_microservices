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

const BARCODES = process.env.BARCODES_SERVICE_URL || 'http://barcodes-service:4002';
const SIZERULES = process.env.SIZERULES_SERVICE_URL || 'http://sizerules-service:4003';

// helpers
function cleanKeywords(arr){
  const out = [];
  for (const k of (arr||[])) {
    const word = String(k?.word||'').trim();
    const position = Number.isFinite(k?.position) ? Math.trunc(k.position) : null;
    if (!word) continue;
    const pos = (position==null) ? null : Math.max(0, Math.min(19, position));
    out.push({ word, position: pos });
  }
  // sort by position then word
  out.sort((a,b) => (a.position??1e9) - (b.position??1e9) || a.word.localeCompare(b.word));
  // dedupe (first wins)
  const seenW = new Set(); const seenP = new Set(); const final = [];
  for (const k of out) {
    const w = k.word.toLowerCase();
    if (seenW.has(w)) continue;
    if (k.position != null && seenP.has(k.position)) continue;
    seenW.add(w); if (k.position != null) seenP.add(k.position);
    final.push(k);
  }
  return final.slice(0,3);
}

// POST /books
app.post('/books', async (req,res) => {
  const b = req.body || {};
  const author = String(b.author||'').trim();
  const publisher = String(b.publisher||'').trim();
  const pages = parseInt(b.pages, 10);
  const width = Number(b.width), height = Number(b.height);
  const title_keywords = cleanKeywords(b.titleKeywords);

  if (!author || !publisher || !Number.isFinite(pages) || !Number.isFinite(width) || !Number.isFinite(height) || !title_keywords.length) {
    return res.status(400).json({ message: 'Invalid payload' });
  }

  // compute prefix and acquire barcode
  const r1 = await fetch(`${SIZERULES}/prefix?width=${encodeURIComponent(width)}&height=${encodeURIComponent(height)}`);
  const { prefix } = await r1.json();
  if (!prefix) return res.status(409).json({ message: 'No prefix available' });
  const r2 = await fetch(`${BARCODES}/acquire`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ prefix }) });
  const j2 = await r2.json();
  if (!r2.ok) return res.status(r2.status).json(j2);
  const barcode = j2.barcode;

  const r = await pool.query(
    `INSERT INTO books (author, publisher, pages, width, height, title_keywords, barcode)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING id, author, publisher, pages, width, height, title_keywords, barcode`,
    [author, publisher, pages, width, height, JSON.stringify(title_keywords), barcode]
  );
  return res.status(201).json(r.rows[0]);
});

// GET /books/:id
app.get('/books/:id', async (req,res) => {
  const id = req.params.id;
  const r = await pool.query('SELECT id, author, publisher, pages, width, height, title_keywords AS "titleKeywords", barcode AS "Barcode" FROM books WHERE id = $1', [id]);
  if (!r.rows.length) return res.status(404).json({ message: 'Not found' });
  return res.json(r.rows[0]);
});

// PUT /books/:id
app.put('/books/:id', async (req,res) => {
  const id = req.params.id;
  const b = req.body || {};
  const author = String(b.author||'').trim();
  const publisher = String(b.publisher||'').trim();
  const pages = parseInt(b.pages, 10);
  const width = Number(b.width), height = Number(b.height);
  const title_keywords = cleanKeywords(b.titleKeywords);

  if (!author || !publisher || !Number.isFinite(pages) || !Number.isFinite(width) || !Number.isFinite(height) || !title_keywords.length) {
    return res.status(400).json({ message: 'Invalid payload' });
  }
  const r = await pool.query(
    `UPDATE books SET author=$1, publisher=$2, pages=$3, width=$4, height=$5, title_keywords=$6, updated_at=NOW()
     WHERE id=$7 RETURNING id`,
    [author, publisher, pages, width, height, JSON.stringify(title_keywords), id]
  );
  if (!r.rows.length) return res.status(404).json({ message: 'Not found' });
  return res.json({ ok: true });
});

app.get('/health', (_req,res) => res.send('ok'));
const PORT = Number(process.env.PORT || 4001);
app.listen(PORT, () => console.log(`books-service listening on :${PORT}`));
