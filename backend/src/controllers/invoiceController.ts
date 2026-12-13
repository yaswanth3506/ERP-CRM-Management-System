
import { Response } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import prisma from "../config/prisma";
import { AuthRequest } from "../middleware/auth";

// ==========================================
// VALIDATION
// ==========================================

const createInvoiceSchema = z.object({
  challanId: z.number().int().positive(),
});

const paymentSchema = z.object({
  amount: z.number().finite().positive(),
  method: z.string().trim().min(2, "Payment method is required"),
  reference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  paymentDate: z.coerce.date().optional(),
});

// ==========================================
// CREATE INVOICE FROM CONFIRMED CHALLAN
// ==========================================

export const createInvoice = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { challanId } = createInvoiceSchema.parse(req.body);

    const invoice = await prisma.$transaction(async (tx) => {
      const challan = await tx.salesChallan.findUnique({
        where: { id: challanId },
        include: {
          items: true,
          customer: true,
        },
      });

      if (!challan) {
        throw new Error("CHALLAN_NOT_FOUND");
      }

      if (challan.status !== "CONFIRMED") {
        throw new Error("CHALLAN_NOT_CONFIRMED");
      }

      const existingInvoice = await tx.invoice.findUnique({
        where: { challanId },
      });

      if (existingInvoice) {
        throw new Error("INVOICE_ALREADY_EXISTS");
      }

      if (challan.items.length === 0) {
        throw new Error("CHALLAN_EMPTY");
      }

      const invoiceItems = challan.items.map((item) => {
        const unitPrice = new Prisma.Decimal(item.unitPrice);

        return {
          productName: item.productName,
          productSku: item.productSku,
          quantity: item.quantity,
          unitPrice,
          lineTotal: unitPrice.mul(item.quantity),
        };
      });

      const totalAmount = invoiceItems.reduce(
        (total, item) => total.plus(item.lineTotal),
        new Prisma.Decimal(0)
      );

      const invoiceNumber =
        `INV-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;

      return tx.invoice.create({
        data: {
          invoiceNumber,
          challanId,
          customerId: challan.customerId,
          totalAmount,
          paidAmount: new Prisma.Decimal(0),
          status: "UNPAID",
          userId: req.user!.id,
          items: {
            create: invoiceItems,
          },
        },
        include: {
          customer: true,
          challan: true,
          items: true,
          payments: true,
        },
      });
    });

    return res.status(201).json({
      message: "Invoice created successfully",
      invoice,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: "Validation failed",
        errors: error.issues,
      });
    }

    const message = error instanceof Error ? error.message : "";

    if (message === "CHALLAN_NOT_FOUND") {
      return res.status(404).json({
        message: "Sales challan not found",
      });
    }

    if (message === "CHALLAN_NOT_CONFIRMED") {
      return res.status(400).json({
        message: "Only confirmed challans can be invoiced",
      });
    }

    if (message === "INVOICE_ALREADY_EXISTS") {
      return res.status(409).json({
        message: "An invoice already exists for this challan",
      });
    }

    if (message === "CHALLAN_EMPTY") {
      return res.status(400).json({
        message: "Cannot generate an invoice without products",
      });
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "An invoice already exists for this challan",
      });
    }

    console.error("Create invoice error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// GET ALL INVOICES
// ==========================================

export const getInvoices = async (
  _req: AuthRequest,
  res: Response
) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: {
        customer: true,
        challan: true,
        items: true,
        payments: {
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            paymentDate: "desc",
          },
        },
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json(invoices);
  } catch (error) {
    console.error("Get invoices error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// GET INVOICE BY ID
// ==========================================

export const getInvoiceById = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid invoice ID",
      });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        challan: true,
        items: true,
        payments: {
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            paymentDate: "desc",
          },
        },
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!invoice) {
      return res.status(404).json({
        message: "Invoice not found",
      });
    }

    return res.status(200).json(invoice);
  } catch (error) {
    console.error("Get invoice error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ==========================================
// RECORD FULL OR PARTIAL PAYMENT
// ==========================================

export const markInvoicePaid = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid invoice ID",
      });
    }

    const data = paymentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
      });

      if (!invoice) {
        throw new Error("INVOICE_NOT_FOUND");
      }

      if (invoice.status === "CANCELLED") {
        throw new Error("INVOICE_CANCELLED");
      }

      const totalAmount = new Prisma.Decimal(invoice.totalAmount);
      const paidAmount = new Prisma.Decimal(invoice.paidAmount);
      const paymentAmount = new Prisma.Decimal(data.amount);

      const outstanding = totalAmount.minus(paidAmount);

      if (paymentAmount.gt(outstanding)) {
        throw new Error("PAYMENT_EXCEEDS_BALANCE");
      }

      const newPaidAmount = paidAmount.plus(paymentAmount);

      let newStatus:
        | "UNPAID"
        | "PARTIALLY_PAID"
        | "PAID";

      if (newPaidAmount.gte(totalAmount)) {
        newStatus = "PAID";
      } else if (newPaidAmount.gt(0)) {
        newStatus = "PARTIALLY_PAID";
      } else {
        newStatus = "UNPAID";
      }

      // Create an actual payment record.
      const payment = await tx.payment.create({
        data: {
          invoiceId: id,
          amount: paymentAmount,
          method: data.method,
          reference: data.reference || null,
          notes: data.notes || null,
          paymentDate: data.paymentDate || new Date(),
          createdById: req.user!.id,
        },
      });

      // Update invoice payment totals and status.
      const updatedInvoice = await tx.invoice.update({
        where: { id },
        data: {
          paidAmount: newPaidAmount,
          status: newStatus,
        },
        include: {
          customer: true,
          challan: true,
          items: true,
          payments: {
            include: {
              createdBy: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
            orderBy: {
              paymentDate: "desc",
            },
          },
        },
      });

      return {
        invoice: updatedInvoice,
        payment,
        outstanding: totalAmount.minus(newPaidAmount),
      };
    });

    return res.status(200).json({
      message: "Payment recorded successfully",
      invoice: result.invoice,
      payment: result.payment,
      outstanding: result.outstanding,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: "Validation failed",
        errors: error.issues,
      });
    }

    const message = error instanceof Error ? error.message : "";

    if (message === "INVOICE_NOT_FOUND") {
      return res.status(404).json({
        message: "Invoice not found",
      });
    }

    if (message === "INVOICE_CANCELLED") {
      return res.status(400).json({
        message: "Payments cannot be recorded for a cancelled invoice",
      });
    }

    if (message === "PAYMENT_EXCEEDS_BALANCE") {
      return res.status(400).json({
        message: "Payment amount cannot exceed the outstanding balance",
      });
    }

    console.error("Record payment error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
