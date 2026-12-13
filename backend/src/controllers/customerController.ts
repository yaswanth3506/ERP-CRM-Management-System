
import { Request, Response } from "express";
import { z } from "zod";
import prisma from "../config/prisma";
import { CustomerStatus, CustomerType } from "@prisma/client";

const customerSchema = z.object({
  name: z.string().min(1),
  mobile: z.string().min(1),
  email: z.string().email(),
  businessName: z.string().min(1),
  gstNumber: z.string().optional(),
  customerType: z.nativeEnum(CustomerType),
  address: z.string().min(1),
  status: z.nativeEnum(CustomerStatus).optional(),
  followUpDate: z.string().datetime().optional().nullable(),
  notes: z.string().optional(),
});

const updateCustomerSchema = customerSchema.partial();

const followUpSchema = z.object({
  note: z.string().min(1),
});

// CREATE CUSTOMER
export const createCustomer = async (req: Request, res: Response) => {
  try {
    const validation = customerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid customer input",
        errors: validation.error.issues,
      });
    }

    const data = validation.data;

    const customer = await prisma.customer.create({
      data: {
        ...data,
        followUpDate: data.followUpDate
          ? new Date(data.followUpDate)
          : null,
      },
    });

    return res.status(201).json({
      message: "Customer created successfully",
      customer,
    });
  } catch (error) {
    console.error("Create customer error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// GET CUSTOMERS
export const getCustomers = async (req: Request, res: Response) => {
  try {
    const search = (req.query.search as string) || "";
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
            { mobile: { contains: search } },
            {
              email: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
            {
              businessName: {
                contains: search,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {};

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.customer.count({ where }),
    ]);

    return res.json({
      customers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get customers error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// GET CUSTOMER DETAILS
export const getCustomerById = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid customer ID",
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        followUps: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    return res.json({ customer });
  } catch (error) {
    console.error("Get customer error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// UPDATE CUSTOMER
export const updateCustomer = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid customer ID",
      });
    }

    const validation = updateCustomerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Invalid customer input",
        errors: validation.error.issues,
      });
    }

    const data = validation.data;

    const existingCustomer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!existingCustomer) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...data,
        followUpDate:
          data.followUpDate === undefined
            ? undefined
            : data.followUpDate
              ? new Date(data.followUpDate)
              : null,
      },
    });

    return res.json({
      message: "Customer updated successfully",
      customer,
    });
  } catch (error) {
    console.error("Update customer error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// ADD FOLLOW-UP NOTE
export const addFollowUp = async (req: Request, res: Response) => {
  try {
    const customerId = Number(req.params.id);

    if (!Number.isInteger(customerId) || customerId <= 0) {
      return res.status(400).json({
        message: "Invalid customer ID",
      });
    }

    const validation = followUpSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Follow-up note is required",
        errors: validation.error.issues,
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    const followUp = await prisma.followUp.create({
      data: {
        customerId,
        note: validation.data.note,
      },
    });

    return res.status(201).json({
      message: "Follow-up added successfully",
      followUp,
    });
  } catch (error) {
    console.error("Add follow-up error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// DELETE CUSTOMER
export const deleteCustomer = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid customer ID",
      });
    }

    const existingCustomer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!existingCustomer) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    await prisma.customer.delete({
      where: { id },
    });

    return res.json({
      message: "Customer deleted successfully",
    });
  } catch (error: any) {
    console.error("Delete customer error:", error);

    // Customer may be referenced by challans or invoices.
    if (error.code === "P2003") {
      return res.status(409).json({
        message:
          "This customer cannot be deleted because it is linked to existing sales challans or invoices.",
      });
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
