require('dotenv').config();
require('express-async-errors');

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/database');
const logger = require('./config/logger');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const urlRoutes = require('./routes/urlRoutes');
const textRoutes = require('./routes/textRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const anomalyRoutes = require('./routes/anomalyRoutes');
const historyRoutes = require('./routes/historyRoutes');
const alertRoutes = require('./routes/alertRoutes');
const authRoutes = require('./routes/authRoutes');
const fileScanRoutes = require('./routes/fileScanRoutes');

const app = express();
const server = http.createServer(app);

// Production-safe CORS helper
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:5000',
].filter(Boolean);

const corsOriginHandler = (origin, callback) => {
  // Allow requests with no origin (like server-to-server, curl, mobile apps)
  if (!origin) return callback(null, true);
  if (!process.env.FRONTEND_URL) {
    // If FRONTEND_URL is not set on cloud host, permit origin dynamically
    return callback(null, true);
  }
  if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
    return callback(null, true);
  }
  return callback(null, true);
};

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: corsOriginHandler,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Make io accessible to routes
app.set('io', io);

// Connect to MongoDB
connectDB();

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// CORS
app.use(cors({
  origin: corsOriginHandler,
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// HTTP logging
app.use(morgan('combined', {
  stream: { write: (message) => logger.info(message.trim()) },
}));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/analyze-url', urlRoutes);
app.use('/api/analyze-text', textRoutes);
app.use('/api/analyze-media', mediaRoutes);
app.use('/api/detect-anomaly', anomalyRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/scan-file', fileScanRoutes);

// Socket.IO connection handler
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);

  socket.on('subscribe-alerts', () => {
    socket.join('alerts-room');
    logger.info(`Client ${socket.id} subscribed to alerts`);
  });

  // Step 1: Client joins a per-scan room to receive 'url-scan-complete'
  socket.on('join-scan-room', (scanId) => {
    if (scanId && typeof scanId === 'string') {
      socket.join(`scan-${scanId}`);
      logger.info(`Client ${socket.id} joined scan room: scan-${scanId}`);
    }
  });

  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
if (require.main === module || (!process.env.VERCEL && !process.env.NOW_REGION)) {
  server.listen(PORT, () => {
    logger.info(`🛡️  AI Cyber Defense Server running on port ${PORT}`);
    logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);
  });
}

module.exports = app;
module.exports.app = app;
module.exports.io = io;
