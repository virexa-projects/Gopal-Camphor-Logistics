import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import { Request, Response, NextFunction } from "express";

// Ensure the profile uploads directory exists
const uploadDir = path.join(process.cwd(), "uploads", "profiles");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Memory storage to process raw buffer directly in Sharp pipeline without writing unoptimized file to disk
const storage = multer.memoryStorage();

// File filter to restrict uploads to valid image types only (Rule 8: Hardened API Security)
const fileFilter = (
  _req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
    "image/bmp",
    "image/tiff",
  ];
  if (allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only image files (JPEG, PNG, WebP, GIF, etc.) are allowed."));
  }
};

/**
 * Multer middleware configured for staff profile picture uploads.
 * Holds file in memory buffer for Sharp WebP pipeline.
 */
export const uploadProfilePhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // Accept up to 10MB raw, Sharp compresses to lightweight WebP
  },
});

/**
 * Middleware that takes any uploaded image from req.file.buffer,
 * converts it to WebP format using Sharp, and saves it to uploads/profiles/.
 */
export async function convertToWebp(req: Request, res: Response, next: NextFunction) {
  if (!req.file) {
    return next();
  }

  try {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const filename = `staff-${uniqueSuffix}.webp`;
    const outputPath = path.join(uploadDir, filename);

    // Convert any incoming image format (JPG, PNG, GIF, BMP, etc.) into WebP with high compression
    await sharp(req.file.buffer)
      .rotate() // Auto-orient based on EXIF metadata (mobile cameras)
      .resize({
        width: 800,
        height: 800,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({
        quality: 85,
        effort: 4,
      })
      .toFile(outputPath);

    // Populate req.file with converted WebP details for downstream controller
    req.file.filename = filename;
    req.file.path = outputPath;
    req.file.mimetype = "image/webp";

    next();
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: "Failed to convert image to WebP format",
      error: error.message,
    });
  }
}
