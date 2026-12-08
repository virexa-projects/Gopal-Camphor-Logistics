import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  uploadProductPhoto,
  convertProductToWebp,
  convertMultipleProductsToWebp,
  uploadSpreadsheet,
} from "../middleware/upload.js";
import { createProductSchema, updateProductSchema } from "../schemas/product.schema.js";
import {
  getProducts,
  getProductCategories,
  getProductById,
  createProduct,
  updateProduct,
  toggleProductActive,
  deleteProduct,
  uploadProductImage,
  uploadProductImages,
} from "../controllers/product.controller.js";
import { importProducts, exportProductsCsv } from "../controllers/product-import.controller.js";

const router = Router();

// Read operations: authenticated catalog listing and categories; admin-only CSV export (Rule 8 & Rule 10)
router.get("/", authenticate, getProducts);
router.get("/categories", authenticate, getProductCategories);
router.get("/export", authenticate, requireRole("admin"), exportProductsCsv);
router.get("/:id", authenticate, getProductById);

// Strictly enforce authentication & Admin role for catalog mutations & uploads (Rule 8)
router.use(authenticate, requireRole("admin"));

// Single image upload converted to WebP
router.post(
  "/upload-image",
  uploadProductPhoto.single("image"),
  convertProductToWebp,
  uploadProductImage
);

// Batch multi-image upload (2 to 6 images) converted to WebP
router.post(
  "/upload-images",
  uploadProductPhoto.array("images", 6),
  convertMultipleProductsToWebp,
  uploadProductImages
);

// Bulk Import Spreadsheet (CSV, Excel .xlsx/.xls) (Rule 1, Rule 8, Rule 10)
router.post(
  "/import",
  uploadSpreadsheet.single("file"),
  importProducts
);

// Product CRUD & Actions
router.post("/", validateBody(createProductSchema), createProduct);
router.put("/:id", validateBody(updateProductSchema), updateProduct);
router.patch("/:id/toggle-active", toggleProductActive);
router.delete("/:id", deleteProduct);

export default router;
