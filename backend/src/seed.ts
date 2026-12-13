import prisma from "./config/prisma";
import bcrypt from "bcrypt";
import { Role } from "@prisma/client";

const users = [
  {
    name: "Admin User",
    email: "admin@erp.com",
    password: "Admin@123",
    role: Role.ADMIN,
  },
  {
    name: "Sales User",
    email: "sales@erp.com",
    password: "Sales@123",
    role: Role.SALES,
  },
  {
    name: "Warehouse User",
    email: "warehouse@erp.com",
    password: "Warehouse@123",
    role: Role.WAREHOUSE,
  },
  {
    name: "Accounts User",
    email: "accounts@erp.com",
    password: "Accounts@123",
    role: Role.ACCOUNTS,
  },
];

async function main() {
  for (const user of users) {
    const hashedPassword = await bcrypt.hash(user.password, 10);

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        password: hashedPassword,
        role: user.role,
      },
      create: {
        name: user.name,
        email: user.email,
        password: hashedPassword,
        role: user.role,
      },
    });

    console.log(`Created/updated: ${user.email}`);
  }

  console.log("All demo users created successfully!");
}

main()
  .catch((error) => {
    console.error("Error creating users:", error);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });   