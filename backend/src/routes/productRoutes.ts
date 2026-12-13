
import { Router } from "express";
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  createStockMovement,
} from "../controllers/productController";

import { authenticate, authorize } from "../middleware/auth";
import { Role } from "@prisma/client";

const router = Router();

router.use(authenticate);

// Product viewing
router.get(
  "/",
  authorize(Role.ADMIN, Role.SALES, Role.WAREHOUSE, Role.ACCOUNTS),
  getProducts
);

router.get(
  "/:id",
  authorize(Role.ADMIN, Role.SALES, Role.WAREHOUSE, Role.ACCOUNTS),
  getProductById
);

// Product management
router.post(
  "/",
  authorize(Role.ADMIN, Role.WAREHOUSE),
  createProduct
);

router.put(
  "/:id",
  authorize(Role.ADMIN, Role.WAREHOUSE),
  updateProduct
);

router.delete(
  "/:id",
  authorize(Role.ADMIN, Role.WAREHOUSE),
  deleteProduct
);

// Inventory management
router.post(
  "/:id/stock-movements",
  authorize(Role.ADMIN, Role.WAREHOUSE),
  createStockMovement
);

export default router;
