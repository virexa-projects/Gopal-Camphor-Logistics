import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  uploadProductPhoto,
  convertProductToWebp,
  convertMultipleProductsToWebp,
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

const router = Router();

// Strictly enforce authentication & Admin role for catalog endpoints (Rule 8)
router.use(authenticate, requireRole("admin"));

// Category options & Product listing
router.get("/", getProducts);
router.get("/categories", getProductCategories);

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

// Product CRUD & Actions
router.post("/", validateBody(createProductSchema), createProduct);
router.get("/:id", getProductById);
router.put("/:id", validateBody(updateProductSchema), updateProduct);
router.patch("/:id/toggle-active", toggleProductActive);
router.delete("/:id", deleteProduct);

export default router;
