
import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";

import {
  createChallan,
  getChallans,
  getChallanById,
  updateChallan,
  confirmChallan,
  cancelChallan,
} from "../controllers/challanController";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  authorize("ADMIN", "SALES", "WAREHOUSE", "ACCOUNTS"),
  getChallans
);

router.get(
  "/:id",
  authorize("ADMIN", "SALES", "WAREHOUSE", "ACCOUNTS"),
  getChallanById
);

router.post(
  "/",
  authorize("ADMIN", "SALES"),
  createChallan
);

router.put(
  "/:id",
  authorize("ADMIN", "SALES"),
  updateChallan
);

router.patch(
  "/:id/confirm",
  authorize("ADMIN", "SALES", "WAREHOUSE"),
  confirmChallan
);

router.patch(
  "/:id/cancel",
  authorize("ADMIN", "SALES"),
  cancelChallan
);

export default router;
