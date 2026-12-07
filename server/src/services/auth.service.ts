import bcrypt from "bcryptjs";
import { AccountType, Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import { LoginInput, RegisterInput } from "../validations/auth.validation";

const BCRYPT_ROUNDS = 12;

// Compared against when no account matches, so unknown emails cost the same
// time as wrong passwords and login latency does not reveal which emails exist.
let dummyPasswordHash: Promise<string> | undefined;
function getDummyPasswordHash() {
  if (!dummyPasswordHash) {
    dummyPasswordHash = bcrypt.hash("workshopos-timing-equaliser", BCRYPT_ROUNDS);
  }
  return dummyPasswordHash;
}

async function registerAccount(input: RegisterInput, accountType: AccountType) {
  const email = input.email.toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, accountType: true, emailVerifiedAt: true, createdAt: true },
  });

  if (existingUser) {
    // Let an account whose first verification email failed resume verification.
    // Never change its password or account type during this recovery path.
    if (existingUser.accountType === accountType && !existingUser.emailVerifiedAt) {
      // The account is not usable until its owner verifies the email. Let the
      // registrant replace the password they just entered before verification.
      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
      await prisma.user.update({
        where: { id: existingUser.id },
        data: { name: input.name, passwordHash },
      });
      return {
        id: existingUser.id,
        name: input.name,
        email: existingUser.email,
        createdAt: existingUser.createdAt,
      };
    }
    throw new Error("EMAIL_ALREADY_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email,
        passwordHash,
        accountType,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });
  } catch (error) {
    // Two simultaneous registrations for one email: the loser hits the unique index.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("EMAIL_ALREADY_EXISTS");
    }
    throw error;
  }
}

export function registerUser(input: RegisterInput) {
  return registerAccount(input, AccountType.STAFF);
}

export function registerCustomerUser(input: RegisterInput) {
  return registerAccount(input, AccountType.CUSTOMER);
}

async function authenticateAccount(input: LoginInput, accountType: AccountType) {
  const email = input.email.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
  });

  // Keep the response identical for unknown accounts and wrong account contexts.
  if (!user || user.accountType !== accountType) {
    await bcrypt.compare(input.password, await getDummyPasswordHash());
    throw new Error("INVALID_CREDENTIALS");
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new Error("INVALID_CREDENTIALS");
  }

  if (!user.emailVerifiedAt) {
    throw new Error("EMAIL_NOT_VERIFIED");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export function loginUser(input: LoginInput) {
  return authenticateAccount(input, AccountType.STAFF);
}

export function loginCustomerUser(input: LoginInput) {
  return authenticateAccount(input, AccountType.CUSTOMER);
}

export async function getCurrentUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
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
