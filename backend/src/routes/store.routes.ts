import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createStoreSchema, updateStoreSchema } from "../schemas/store.schema.js";
import {
  getStores,
  getStoreFilterOptions,
  getStoreById,
  createStore,
  updateStore,
  deleteStore,
} from "../controllers/store.controller.js";

const router = Router();

// Strictly enforce authentication & Admin role for all store management endpoints (Rule 8)
router.use(authenticate, requireRole("admin"));

// List & Filter options
router.get("/", getStores);
router.get("/filter-options", getStoreFilterOptions);

// Store CRUD operations
router.post("/", validateBody(createStoreSchema), createStore);
router.get("/:id", getStoreById);
router.put("/:id", validateBody(updateStoreSchema), updateStore);
router.delete("/:id", deleteStore);

export default router;
