
import { Response } from "express";
import { z } from "zod";
import prisma from "../config/prisma";
import { AuthRequest } from "../middleware/auth";

// ==========================================
// VALIDATION
// ==========================================

const challanSchema = z.object({
  customerId: z.number().int().positive(),
  items: z.array(
    z.object({
      productId: z.number().int().positive(),
      quantity: z.number().int().positive(),
    })
  ).min(1, "Add at least one product"),
});

// ==========================================
// CREATE CHALLAN
// ==========================================

export const createChallan = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const data = challanSchema.parse(req.body);

    const customer = await prisma.customer.findUnique({
      where: { id: data.customerId },
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    const productIds = [...new Set(data.items.map(item => item.productId))];

    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    if (products.length !== productIds.length) {
      return res.status(400).json({
        message: "One or more products do not exist",
      });
    }

    const productMap = new Map(
      products.map(product => [product.id, product])
    );

    const totalQuantity = data.items.reduce(
      (total, item) => total + item.quantity,
      0
    );

    const challan = await prisma.salesChallan.create({
      data: {
        challanNumber: `CH-${Date.now()}`,
        customerId: data.customerId,
        totalQuantity,
        createdById: req.user!.id,
        items: {
          create: data.items.map(item => {
            const product = productMap.get(item.productId)!;

            return {
              productId: product.id,
              productName: product.name,
              productSku: product.sku,
              unitPrice: product.unitPrice,
              quantity: item.quantity,
            };
          }),
        },
      },
      include: {
        customer: true,
        createdBy: {
          select: { id: true, name: true },
        },
        items: true,
      },
    });

    return res.status(201).json({
      message: "Sales challan created successfully",
      challan,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: "Validation failed",
        errors: error.issues,
      });
    }

    console.error("Create challan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// GET ALL CHALLANS
// ==========================================

export const getChallans = async (
  _req: AuthRequest,
  res: Response
) => {
  try {
    const challans = await prisma.salesChallan.findMany({
      include: {
        customer: true,
        createdBy: {
          select: { id: true, name: true },
        },
        items: true,
        invoice: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json(challans);
  } catch (error) {
    console.error("Get challans error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// GET CHALLAN BY ID
// ==========================================

export const getChallanById = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid challan ID",
      });
    }

    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: {
        customer: true,
        createdBy: {
          select: { id: true, name: true },
        },
        items: true,
        invoice: true,
      },
    });

    if (!challan) {
      return res.status(404).json({
        message: "Sales challan not found",
      });
    }

    return res.status(200).json(challan);
  } catch (error) {
    console.error("Get challan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// UPDATE DRAFT CHALLAN
// ==========================================

export const updateChallan = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid challan ID",
      });
    }

    const data = challanSchema.parse(req.body);

    const existing = await prisma.salesChallan.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({
        message: "Sales challan not found",
      });
    }

    if (existing.status !== "DRAFT") {
      return res.status(400).json({
        message: "Only draft challans can be edited",
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: data.customerId },
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    const productIds = [...new Set(data.items.map(item => item.productId))];

    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    if (products.length !== productIds.length) {
      return res.status(400).json({
        message: "One or more products do not exist",
      });
    }

    const productMap = new Map(
      products.map(product => [product.id, product])
    );

    const totalQuantity = data.items.reduce(
      (total, item) => total + item.quantity,
      0
    );

    const challan = await prisma.$transaction(async tx => {
      await tx.challanItem.deleteMany({
        where: { challanId: id },
      });

      return tx.salesChallan.update({
        where: { id },
        data: {
          customerId: data.customerId,
          totalQuantity,
          items: {
            create: data.items.map(item => {
              const product = productMap.get(item.productId)!;

              return {
                productId: product.id,
                productName: product.name,
                productSku: product.sku,
                unitPrice: product.unitPrice,
                quantity: item.quantity,
              };
            }),
          },
        },
        include: {
          customer: true,
          items: true,
        },
      });
    });

    return res.status(200).json({
      message: "Sales challan updated successfully",
      challan,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: "Validation failed",
        errors: error.issues,
      });
    }

    console.error("Update challan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// CONFIRM CHALLAN AND DEDUCT STOCK
// ==========================================

export const confirmChallan = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid challan ID",
      });
    }

    const result = await prisma.$transaction(async tx => {
      const challan = await tx.salesChallan.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!challan) {
        throw new Error("CHALLAN_NOT_FOUND");
      }

      if (challan.status !== "DRAFT") {
        throw new Error("CHALLAN_NOT_DRAFT");
      }

      if (challan.items.length === 0) {
        throw new Error("CHALLAN_EMPTY");
      }

      // Combine duplicate product lines before checking stock.
      const quantities = new Map<number, number>();

      for (const item of challan.items) {
        quantities.set(
          item.productId,
          (quantities.get(item.productId) || 0) + item.quantity
        );
      }

      for (const [productId, quantity] of quantities) {
        const updated = await tx.product.updateMany({
          where: {
            id: productId,
            currentStock: { gte: quantity },
          },
          data: {
            currentStock: { decrement: quantity },
          },
        });

        if (updated.count !== 1) {
          throw new Error(`INSUFFICIENT_STOCK:${productId}`);
        }

        await tx.stockMovement.create({
          data: {
            productId,
            quantity,
            type: "OUT",
            reason: `Sales challan ${challan.challanNumber}`,
            createdById: req.user!.id,
          },
        });
      }

      return tx.salesChallan.update({
        where: { id },
        data: { status: "CONFIRMED" },
        include: {
          customer: true,
          items: true,
          createdBy: {
            select: { id: true, name: true },
          },
        },
      });
    });

    return res.status(200).json({
      message: "Sales challan confirmed and stock deducted successfully",
      challan: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message === "CHALLAN_NOT_FOUND") {
      return res.status(404).json({
        message: "Sales challan not found",
      });
    }

    if (message === "CHALLAN_NOT_DRAFT") {
      return res.status(400).json({
        message: "Only draft challans can be confirmed",
      });
    }

    if (message === "CHALLAN_EMPTY") {
      return res.status(400).json({
        message: "Cannot confirm a challan without products",
      });
    }

    if (message.startsWith("INSUFFICIENT_STOCK:")) {
      return res.status(400).json({
        message: "Insufficient stock for one or more products. No stock was deducted.",
      });
    }

    console.error("Confirm challan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// CANCEL CHALLAN
// ==========================================

export const cancelChallan = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid challan ID",
      });
    }

    const result = await prisma.$transaction(async tx => {
      const challan = await tx.salesChallan.findUnique({
        where: { id },
        include: {
          items: true,
          invoice: true,
        },
      });

      if (!challan) {
        throw new Error("CHALLAN_NOT_FOUND");
      }

      if (challan.status === "CANCELLED") {
        throw new Error("CHALLAN_ALREADY_CANCELLED");
      }

      if (challan.invoice) {
        throw new Error("CHALLAN_HAS_INVOICE");
      }

      // Restore stock if the challan had already been confirmed.
      if (challan.status === "CONFIRMED") {
        const quantities = new Map<number, number>();

        for (const item of challan.items) {
          quantities.set(
            item.productId,
            (quantities.get(item.productId) || 0) + item.quantity
          );
        }

        for (const [productId, quantity] of quantities) {
          await tx.product.update({
            where: { id: productId },
            data: {
              currentStock: { increment: quantity },
            },
          });

          await tx.stockMovement.create({
            data: {
              productId,
              quantity,
              type: "IN",
              reason: `Cancellation of sales challan ${challan.challanNumber}`,
              createdById: req.user!.id,
            },
          });
        }
      }

      return tx.salesChallan.update({
        where: { id },
        data: { status: "CANCELLED" },
        include: {
          customer: true,
          items: true,
        },
      });
    });

    return res.status(200).json({
      message: "Sales challan cancelled successfully",
      challan: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message === "CHALLAN_NOT_FOUND") {
      return res.status(404).json({
        message: "Sales challan not found",
      });
    }

    if (message === "CHALLAN_ALREADY_CANCELLED") {
      return res.status(400).json({
        message: "Sales challan is already cancelled",
      });
    }

    if (message === "CHALLAN_HAS_INVOICE") {
      return res.status(400).json({
        message: "This challan has an invoice. Cancel or resolve the invoice before cancelling the challan.",
      });
    }

    console.error("Cancel challan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
