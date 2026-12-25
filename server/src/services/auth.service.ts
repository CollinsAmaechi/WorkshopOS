import bcrypt from "bcryptjs";
import { AccountType } from "@prisma/client";
import { prisma } from "../config/database";
import { LoginInput, RegisterInput } from "../validations/auth.validation";

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  return prisma.user.create({
    data: {
      name: input.name,
      email,
      passwordHash,
      accountType: AccountType.STAFF,
    },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
    },
  });
}

export async function loginUser(input: LoginInput) {
  const email = input.email.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email, accountType: AccountType.STAFF },
  });

  if (!user) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new Error("INVALID_CREDENTIALS");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function getCurrentUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId, accountType: AccountType.STAFF },
    select: {
      id: true,
      name: true,
      email: true,
      memberships: {
        select: {
          role: true,
          workshop: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
      ownedWorkshops: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      createdAt: true,
    },
  });
}