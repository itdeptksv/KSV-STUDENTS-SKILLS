const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      frameSrc: [
        "'self'",
        'blob:',
        'https://www.youtube.com',
        'https://www.youtube-nocookie.com',
        'https://player.vimeo.com',
      ],
    },
  },
}));

const allowedOrigins = (process.env.CLIENT_URL || process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',').map((s) => s.trim());

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      cb(null, true);
    } else {
      cb(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500 }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check — matches both /api/health and legacy /api/v1/health
app.get(['/api/health', '/api/v1/health'], (req, res) =>
  res.json({ success: true, message: 'Kanchi Skill Education API running', timestamp: new Date() })
);

// Routes — support both /api and /api/v1 prefixes
const routes = [
  ['/auth', './routes/auth'],
  ['/users', './routes/users'],
  ['/academic', './routes/academic'],
  ['/submissions', './routes/submissions'],
  ['/classes', './routes/classes'],
  ['/students', './routes/students'],
  ['/skills', './routes/skills'],
  ['/assessments', './routes/assessments'],
  ['/competitions', './routes/competitions'],
  ['/gallery', './routes/gallery'],
  ['/reports', './routes/reports'],
  ['', './routes/misc'],
];

for (const [path, routeFile] of routes) {
  app.use(`/api${path}`, require(routeFile));
  app.use(`/api/v1${path}`, require(routeFile));
}

// Serve the built React + Vite client (production / Cloud Run).
// The Dockerfile copies the client build output to server/public.
const clientDist = path.join(__dirname, 'public');
const hasClientBuild = fs.existsSync(path.join(clientDist, 'index.html'));

if (hasClientBuild) {
  app.use(express.static(clientDist));
  // SPA fallback — any non-API GET route returns index.html.
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res) =>
    res.sendFile(path.join(clientDist, 'index.html'))
  );
}

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
