
import { Request, Response } from "express";
import { z } from "zod";
import prisma from "../config/prisma";
import { AuthRequest } from "../middleware/auth";
import { StockMovementType } from "@prisma/client";

const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  sku: z.string().trim().min(1, "SKU is required"),
  category: z.string().trim().min(1, "Category is required"),
  unitPrice: z.number().positive("Unit price must be greater than zero"),
  minStockAlert: z.number().int().min(0),
  location: z.string().trim().min(1, "Location is required"),
});

const updateProductSchema = productSchema.partial();

const stockMovementSchema = z.object({
  quantity: z.number().int().positive("Quantity must be greater than zero"),
  type: z.nativeEnum(StockMovementType),
  reason: z.string().trim().min(1, "Reason is required"),
});

// CREATE PRODUCT
export const createProduct = async (req: Request, res: Response) => {
  try {
    const validation = productSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid product input",
        errors: validation.error.issues,
      });
    }

    const product = await prisma.product.create({
      data: {
        ...validation.data,
        currentStock: 0,
      },
    });

    return res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (error: any) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "SKU already exists. Please use a different SKU.",
      });
    }

    console.error("Create product error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// GET PRODUCTS WITH SEARCH AND PAGINATION
export const getProducts = async (req: Request, res: Response) => {
  try {
    const search = String(req.query.search || "").trim();
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(
      Math.max(Number(req.query.limit) || 10, 1),
      100
    );

    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            {
              name: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              sku: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              category: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {};

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: "desc",
        },
      }),
      prisma.product.count({ where }),
    ]);

    return res.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get products error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// GET PRODUCT DETAILS AND STOCK MOVEMENT HISTORY
export const getProductById = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        stockMovements: {
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    return res.json({ product });
  } catch (error) {
    console.error("Get product error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// UPDATE PRODUCT DETAILS
export const updateProduct = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const validation = updateProductSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid product input",
        errors: validation.error.issues,
      });
    }

    const existingProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!existingProduct) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const product = await prisma.product.update({
      where: { id },
      data: validation.data,
    });

    return res.json({
      message: "Product updated successfully",
      product,
    });
  } catch (error: any) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "SKU already exists. Please use a different SKU.",
      });
    }

    console.error("Update product error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// DELETE PRODUCT
export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    // Find product and check related records
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            stockMovements: true,
            challanItems: true,
          },
        },
      },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const stockMovements = product._count.stockMovements;
    const challanItems = product._count.challanItems;

    // Prevent deleting products linked to business history
    if (stockMovements > 0 || challanItems > 0) {
      return res.status(409).json({
        message:
          "This product cannot be deleted because it has existing stock history or sales challans.",
        stockMovements,
        challanItems,
      });
    }

    await prisma.product.delete({
      where: { id },
    });

    return res.status(200).json({
      message: "Product deleted successfully",
    });
  } catch (error: any) {
    console.error("Delete product error:", error);

    if (error.code === "P2003" || error.code === "P2014") {
      return res.status(409).json({
        message:
          "This product cannot be deleted because it is linked to existing records.",
      });
    }

    if (error.code === "P2025") {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// RECORD STOCK MOVEMENT
export const createStockMovement = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const productId = Number(req.params.id);

    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const validation = stockMovementSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid stock movement input",
        errors: validation.error.issues,
      });
    }

    if (!req.user?.id) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { quantity, type, reason } = validation.data;

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (type === StockMovementType.IN) {
        await tx.product.update({
          where: { id: productId },
          data: {
            currentStock: {
              increment: quantity,
            },
          },
        });
      } else {
        const updateResult = await tx.product.updateMany({
          where: {
            id: productId,
            currentStock: {
              gte: quantity,
            },
          },
          data: {
            currentStock: {
              decrement: quantity,
            },
          },
        });

        if (updateResult.count === 0) {
          throw new Error("INSUFFICIENT_STOCK");
        }
      }

      const movement = await tx.stockMovement.create({
        data: {
          productId,
          quantity,
          type,
          reason,
          createdById: req.user!.id,
        },
      });

      const updatedProduct = await tx.product.findUnique({
        where: { id: productId },
      });

      return {
        movement,
        updatedProduct,
      };
    });

    return res.status(201).json({
      message: "Stock movement recorded successfully",
      movement: result.movement,
      currentStock: result.updatedProduct?.currentStock,
    });
  } catch (error: any) {
    if (error.message === "INSUFFICIENT_STOCK") {
      return res.status(400).json({
        message: "Insufficient stock for this movement",
      });
    }

    console.error("Stock movement error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
