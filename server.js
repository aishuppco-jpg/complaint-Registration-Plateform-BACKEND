require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const complaintsRouter = require('./routes/complaints');
const aiRouter = require('./routes/ai');

const app  = express();
const PORT = process.env.PORT || 3000;

/* ─── Middleware ─────────────────────────────────────────────────────────── */

// Allow requests from the frontend (CORS)
app.use(cors({
  origin: '*',          // In production, replace with your frontend URL
  methods: ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));

// Parse incoming JSON request bodies
app.use(express.json());

// Serve the frontend as static files
app.use(express.static(path.join(__dirname, 'FRONTEND')));

/* ─── API Routes ─────────────────────────────────────────────────────────── */
app.use('/api/complaints', complaintsRouter);
app.use('/api/ai', aiRouter);

/* ─── Root route → serves the frontend ──────────────────────────────────── */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'FRONTEND', 'index.html'));
});

/* ─── 404 handler (for unknown API routes) ───────────────────────────────── */
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

/* ─── Global error handler ───────────────────────────────────────────────── */
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({
    success: false,
    message: 'Internal server error.',
    error: err.message,
  });
});

/* ─── Start server ───────────────────────────────────────────────────────── */
app.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║     Complaint Registration Backend        ║');
  console.log('  ╠══════════════════════════════════════════╣');
  console.log(`  ║  Server running at http://localhost:${PORT}  ║`);
  console.log('  ║  Frontend:  GET  /                        ║');
  console.log('  ║  API:       POST /api/complaints           ║');
  console.log('  ║  API:       GET  /api/complaints           ║');
  console.log('  ║  API:       GET  /api/complaints/:id       ║');
  console.log('  ║  API:       DEL  /api/complaints/:id       ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
});
