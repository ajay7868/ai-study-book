const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

const bookStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'pdfFile') {
      cb(null, path.join(UPLOAD_DIR, 'books'));
    } else if (file.fieldname === 'coverImage') {
      cb(null, path.join(UPLOAD_DIR, 'covers'));
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'pdfFile') {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed for book upload'), false);
    }
  } else if (file.fieldname === 'coverImage') {
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedImageTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed'), false);
    }
  } else {
    cb(new Error('Unexpected field'), false);
  }
};

const bookUpload = multer({
  storage: bookStorage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_PDF_SIZE) || 52428800,
  },
}).fields([
  { name: 'pdfFile', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 },
]);

/**
 * Validate uploaded file magic bytes after multer saves them.
 * Prevents spoofed MIME types (e.g., .exe renamed to .pdf).
 */
const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46]); // %PDF
const IMAGE_MAGIC = {
  jpeg: Buffer.from([0xFF, 0xD8, 0xFF]),
  png: Buffer.from([0x89, 0x50, 0x4E, 0x47]),
  gif: Buffer.from([0x47, 0x49, 0x46]),
  webp: Buffer.from([0x52, 0x49, 0x46, 0x46]), // RIFF header
};

const validateFileContent = (req, res, next) => {
  if (!req.files) return next();

  try {
    // Validate PDF
    if (req.files.pdfFile && req.files.pdfFile[0]) {
      const pdfPath = req.files.pdfFile[0].path;
      const fd = fs.openSync(pdfPath, 'r');
      const header = Buffer.alloc(4);
      fs.readSync(fd, header, 0, 4, 0);
      fs.closeSync(fd);

      if (!header.subarray(0, 4).equals(PDF_MAGIC)) {
        fs.unlinkSync(pdfPath);
        return res.status(400).json({ success: false, message: 'Invalid PDF file. File content does not match PDF format.' });
      }
    }

    // Validate image
    if (req.files.coverImage && req.files.coverImage[0]) {
      const imgPath = req.files.coverImage[0].path;
      const fd = fs.openSync(imgPath, 'r');
      const header = Buffer.alloc(12);
      fs.readSync(fd, header, 0, 12, 0);
      fs.closeSync(fd);

      const isValid =
        header.subarray(0, 3).equals(IMAGE_MAGIC.jpeg) ||
        header.subarray(0, 4).equals(IMAGE_MAGIC.png) ||
        header.subarray(0, 3).equals(IMAGE_MAGIC.gif) ||
        header.subarray(0, 4).equals(IMAGE_MAGIC.webp);

      if (!isValid) {
        fs.unlinkSync(imgPath);
        return res.status(400).json({ success: false, message: 'Invalid image file. File content does not match image format.' });
      }
    }
  } catch (err) {
    return res.status(400).json({ success: false, message: 'File validation failed.' });
  }

  next();
};

module.exports = { bookUpload, validateFileContent };
