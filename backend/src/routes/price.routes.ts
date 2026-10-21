import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  createPriceSchema,
  updatePriceSchema,
  batchSavePricesSchema,
} from "../schemas/price.schema.js";
import {
  getPrices,
  getPriceFilterOptions,
  createPrice,
  updatePrice,
  deletePrice,
  batchSavePrices,
} from "../controllers/price.controller.js";

const router = Router();

// Read operations: open pricing rules for field sales order desk (Rule 8 & Rule 10)
router.get("/", getPrices);
router.get("/filter-options", getPriceFilterOptions);

// Price write/mutations: strictly admin only (Rule 8)
router.use(authenticate, requireRole("admin"));

// Batch save for product price changes
router.post("/batch-save", validateBody(batchSavePricesSchema), batchSavePrices);

// Individual Price CRUD operations
router.post("/", validateBody(createPriceSchema), createPrice);
router.put("/:id", validateBody(updatePriceSchema), updatePrice);
router.delete("/:id", deletePrice);

export default router;
