import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { uploadSpreadsheet } from "../middleware/upload.js";
import { createStoreSchema, updateStoreSchema } from "../schemas/store.schema.js";
import {
  getStores,
  getStoreFilterOptions,
  getStoreById,
  createStore,
  updateStore,
  deleteStore,
} from "../controllers/store.controller.js";
import {
  downloadStoreTemplate,
  exportStores,
  importStores,
} from "../controllers/store-import-export.controller.js";

const router = Router();

// Read operations: authenticated store directory and filter options (Rule 8 & Rule 10)
router.get("/", authenticate, getStores);
router.get("/filter-options", authenticate, getStoreFilterOptions);
router.get("/template", authenticate, requireRole("admin"), downloadStoreTemplate);
router.get("/export", authenticate, requireRole("admin"), exportStores);
router.get("/:id", authenticate, getStoreById);

// Store write/mutations: strictly admin only (Rule 8)
router.post(
  "/import",
  authenticate,
  requireRole("admin"),
  uploadSpreadsheet.single("file"),
  importStores
);
router.post("/", authenticate, requireRole("admin"), validateBody(createStoreSchema), createStore);
router.put("/:id", authenticate, requireRole("admin"), validateBody(updateStoreSchema), updateStore);
router.delete("/:id", authenticate, requireRole("admin"), deleteStore);

export default router;
