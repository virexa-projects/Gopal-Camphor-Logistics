import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import {
  getLocations,
  getLocationTree,
  createLocation,
  bulkCreateLocations,
  quickAddLocation,
  updateLocation,
  deleteLocation,
} from "../controllers/location.controller.js";

const router = Router();

// Location tree and master list accessible to order desk and admin
router.get("/tree", getLocationTree);
router.get("/", authenticate, getLocations);

// Quick-add for creatable dropdowns across product pricing and store setup
router.post("/quick-add", authenticate, quickAddLocation);

// Admin-only Master Location management (Rule 8)
router.post("/bulk", authenticate, requireRole("admin"), bulkCreateLocations);
router.post("/", authenticate, requireRole("admin"), createLocation);
router.put("/:id", authenticate, requireRole("admin"), updateLocation);
router.delete("/:id", authenticate, requireRole("admin"), deleteLocation);

export default router;
