const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { scanFileHandler } = require('../controllers/fileScanController');
const { optionalAuth } = require('../middleware/authMiddleware');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Sanitize filename
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});

// Accept all file types for scanning (we analyze whatever is uploaded)
const upload = multer({
  storage,
  limits: { fileSize: 32 * 1024 * 1024 }, // 32MB max
});

router.post('/', optionalAuth, upload.single('file'), scanFileHandler);

module.exports = router;
