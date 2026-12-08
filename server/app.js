const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;
const path = require('path');
const fs = require('fs');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Trust the Cloud Run / reverse-proxy X-Forwarded-* headers for rate limiting & IP detection
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      imgSrc: ["'self'", 'data:', 'blob:'],
      mediaSrc: ["'self'", 'blob:'],
      connectSrc: [
        "'self'",
        'https://*.firebasedatabase.app',
        'wss://*.firebasedatabase.app',
        'https://*.googleapis.com',
        'https://*.run.app',
        'https://*.cloud.run',
      ],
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

const normalizeOrigin = (url) => String(url || '').trim().replace(/\/+$/, '');
const envOrigins = [process.env.CLIENT_URL, process.env.ALLOWED_ORIGINS]
  .filter(Boolean)
  .join(',')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);
const allowedOrigins = Array.from(new Set([
  ...envOrigins,
  'https://kanchiskillseducation.cloud.run',
  'https://kanchiskilleducation-hqzjfbnpiq-as.a.run.app',
  'http://localhost:5173',
]));

app.use(['/api', '/api/v1'], cors({
  origin: (origin, cb) => {
    const normalized = normalizeOrigin(origin);
    if (
      !origin
      || allowedOrigins.includes(normalized)
      || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)
    ) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
  credentials: true,
}));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip || '127.0.0.1'),
  validate: { forwardedHeader: false },
}));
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
  ['/files', './routes/files'],
  ['', './routes/misc'],
];

for (const [path, routeFile] of routes) {
  app.use(`/api${path}`, require(routeFile));
  app.use(`/api/v1${path}`, require(routeFile));
}

const createPerformanceRouter = require('./routes/performances');
app.use('/api/classroom-performances', createPerformanceRouter('classroomPerformances'));
app.use('/api/v1/classroom-performances', createPerformanceRouter('classroomPerformances'));
app.use('/api/competition-performances', createPerformanceRouter('competitionPerformances'));
app.use('/api/v1/competition-performances', createPerformanceRouter('competitionPerformances'));

// Serve uploaded files (submissions, gallery, etc.)
const uploadRoot = path.resolve(process.env.UPLOAD_DIR || 'uploads');
app.use('/uploads', express.static(uploadRoot));

// Serve the built React + Vite client (production / Cloud Run).
// The Dockerfile copies the client build output to server/public.
const clientDist = path.join(__dirname, 'public');
const hasClientBuild = fs.existsSync(path.join(clientDist, 'index.html'));

if (hasClientBuild) {
  app.use(express.static(clientDist));
  // SPA fallback — any non-API, non-upload GET route returns index.html.
  app.get(/^(?!\/(api|uploads)(?:\/|$)).*/, (req, res) =>
    res.sendFile(path.join(clientDist, 'index.html'))
  );
}

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
