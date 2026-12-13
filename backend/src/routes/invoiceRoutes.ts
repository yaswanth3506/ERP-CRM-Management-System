
import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";

import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  markInvoicePaid,
} from "../controllers/invoiceController";

const router = Router();

router.use(authenticate);

// Create invoice from a confirmed challan
router.post(
  "/",
  authorize("ADMIN", "ACCOUNTS"),
  createInvoice
);

// View invoices
router.get(
  "/",
  authorize("ADMIN", "ACCOUNTS", "SALES"),
  getInvoices
);

router.get(
  "/:id",
  authorize("ADMIN", "ACCOUNTS", "SALES"),
  getInvoiceById
);

// Record full or partial payment
router.patch(
  "/:id/pay",
  authorize("ADMIN", "ACCOUNTS"),
  markInvoicePaid
);

export default router;
