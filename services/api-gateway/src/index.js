import express from 'express';
import morgan from 'morgan';
import helmet from 'helmet';
import cors from 'cors';
import { createProxyMiddleware } from 'http-proxy-middleware';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(helmet());
app.use(morgan('dev'));

// CORS (mostly noop when UI served from same origin)
app.use(cors({ origin: (process.env.CORS_ORIGIN||'').split(',').filter(Boolean) || true }));

// Static UI
app.use('/', express.static(path.join(__dirname, '..', 'public')));

const BOOKS = process.env.BOOKS_SERVICE_URL || 'http://localhost:4001';
const BARCODES = process.env.BARCODES_SERVICE_URL || 'http://localhost:4002';

// Proxies
app.use('/api/books', createProxyMiddleware({ target: BOOKS, changeOrigin: true, pathRewrite: {'^/api':''} }));
app.use('/api/barcodes', createProxyMiddleware({ target: BARCODES, changeOrigin: true, pathRewrite: {'^/api':''} }));

// Health
app.get('/health', (_req,res) => res.send('ok'));

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => console.log(`api-gateway listening on :${PORT}`));
