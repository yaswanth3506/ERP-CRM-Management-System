
import { Router } from "express";
import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  addFollowUp,
} from "../controllers/customerController";
import { authenticate, authorize } from "../middleware/auth";
import { Role } from "@prisma/client";

const router = Router();

// All customer routes require authentication
router.use(authenticate);

// Admin and Sales can manage customer CRM records
router.post("/", authorize(Role.ADMIN, Role.SALES), createCustomer);
router.get("/", authorize(Role.ADMIN, Role.SALES), getCustomers);
router.get("/:id", authorize(Role.ADMIN, Role.SALES), getCustomerById);
router.put("/:id", authorize(Role.ADMIN, Role.SALES), updateCustomer);
router.delete("/:id", authorize(Role.ADMIN, Role.SALES), deleteCustomer);
router.post("/:id/follow-ups", authorize(Role.ADMIN, Role.SALES), addFollowUp);

export default router;
