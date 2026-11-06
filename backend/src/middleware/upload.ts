import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import { Request, Response, NextFunction } from "express";

// Ensure upload directories exist
const profileUploadDir = path.join(process.cwd(), "uploads", "profiles");
if (!fs.existsSync(profileUploadDir)) {
  fs.mkdirSync(profileUploadDir, { recursive: true });
}

const productUploadDir = path.join(process.cwd(), "uploads", "products");
if (!fs.existsSync(productUploadDir)) {
  fs.mkdirSync(productUploadDir, { recursive: true });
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
 */
export const uploadProfilePhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // Accept up to 10MB raw, Sharp compresses to lightweight WebP
  },
});

/**
 * Multer middleware configured for product photo uploads.
 */
export const uploadProductPhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 12 * 1024 * 1024, // Up to 12MB raw
  },
});

/**
 * Middleware that takes any uploaded profile image from req.file.buffer,
 * converts it to WebP format using Sharp, and saves it to uploads/profiles/.
 */
export async function convertToWebp(req: Request, res: Response, next: NextFunction) {
  if (!req.file) {
    return next();
  }

  try {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const filename = `staff-${uniqueSuffix}.webp`;
    const outputPath = path.join(profileUploadDir, filename);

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

/**
 * Middleware that takes any uploaded product image from req.file.buffer,
 * converts it to WebP format using Sharp, and saves it to uploads/products/.
 */
export async function convertProductToWebp(req: Request, res: Response, next: NextFunction) {
  if (!req.file) {
    return next();
  }

  try {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const filename = `product-${uniqueSuffix}.webp`;
    const outputPath = path.join(productUploadDir, filename);

    // Convert any incoming image format into WebP with crisp 800x800 resolution
    await sharp(req.file.buffer)
      .rotate()
      .resize({
        width: 800,
        height: 800,
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .webp({
        quality: 88,
        effort: 4,
      })
      .toFile(outputPath);

    // Populate req.file with converted WebP details
    req.file.filename = filename;
    req.file.path = outputPath;
    req.file.mimetype = "image/webp";

    next();
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: "Failed to convert product image to WebP format",
      error: error.message,
    });
  }
}

/**
 * Middleware that takes multiple uploaded product images (2 to 6 files),
 * converts each image into WebP format using Sharp, and saves to uploads/products/.
 */
export async function convertMultipleProductsToWebp(req: Request, res: Response, next: NextFunction) {
  const files: Express.Multer.File[] = [];

  if (req.file) {
    files.push(req.file);
  } else if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === "object") {
    for (const key of Object.keys(req.files)) {
      const fieldFiles = (req.files as Record<string, Express.Multer.File[]>)[key];
      if (Array.isArray(fieldFiles)) {
        files.push(...fieldFiles);
      }
    }
  }

  if (files.length === 0) {
    return next();
  }

  try {
    const convertedUrls: string[] = [];

    for (const file of files) {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const filename = `product-${uniqueSuffix}.webp`;
      const outputPath = path.join(productUploadDir, filename);

      await sharp(file.buffer)
        .rotate()
        .resize({
          width: 800,
          height: 800,
          fit: "contain",
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .webp({
          quality: 88,
          effort: 4,
        })
        .toFile(outputPath);

      file.filename = filename;
      file.path = outputPath;
      file.mimetype = "image/webp";
      convertedUrls.push(`/uploads/products/${filename}`);
    }

    (req as any).convertedUrls = convertedUrls;
    next();
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: "Failed to convert product images to WebP format",
      error: error.message,
    });
  }
}

/**
 * Multer middleware configured for spreadsheet imports (CSV, Excel .xlsx, .xls) (Rule 8: Hardened Security).
 */
export const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB limit
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = [".csv", ".xlsx", ".xls"];
    if (
      allowed.includes(ext) ||
      file.mimetype.includes("csv") ||
      file.mimetype.includes("sheet") ||
      file.mimetype.includes("excel") ||
      file.mimetype === "text/plain" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file format. Please upload a CSV or Excel (.xlsx / .xls) spreadsheet."));
    }
  },
});

