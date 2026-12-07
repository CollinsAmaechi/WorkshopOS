import { createHmac } from "node:crypto";
import jwt, { Secret, SignOptions } from "jsonwebtoken";

const MASTER_SECRET = process.env.JWT_SECRET || "";
const JWT_ALGORITHM = "HS256" as const;
const TOKEN_ISSUER = "workshopos-api";
const STAFF_AUDIENCE = "workshopos-staff";
const CUSTOMER_AUDIENCE = "workshopos-customer";

function resolveSigningSecret(environmentName: string, context: string): Secret {
  const configuredSecret = process.env[environmentName];

  if (configuredSecret) {
    if (configuredSecret.length < 32) {
      throw new Error(`${environmentName} must contain at least 32 characters`);
    }
    return configuredSecret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(`${environmentName} must be configured in production`);
  }

  if (!MASTER_SECRET) {
    throw new Error("JWT_SECRET or dedicated context signing secrets must be configured");
  }

  if (MASTER_SECRET.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }

  // Development compatibility: derive distinct keys from the legacy master secret.
  return createHmac("sha256", MASTER_SECRET)
    .update(`workshopos:${context}:jwt-signing-key:v1`)
    .digest();
}

const STAFF_SECRET = resolveSigningSecret("STAFF_JWT_SECRET", "staff");
const CUSTOMER_SECRET = resolveSigningSecret("CUSTOMER_JWT_SECRET", "customer");

if (String(STAFF_SECRET) === String(CUSTOMER_SECRET)) {
  throw new Error("STAFF_JWT_SECRET and CUSTOMER_JWT_SECRET must be different");
}

function signToken(userId: string, secret: Secret, audience: string): string {
  const options: SignOptions = {
    algorithm: JWT_ALGORITHM,
    expiresIn: "7d",
    audience,
    issuer: TOKEN_ISSUER,
  };
  return jwt.sign({ sub: userId }, secret, options);
}

function verifyContextToken(
  token: string,
  secret: Secret,
  audience: string
): jwt.JwtPayload {
  const decoded = jwt.verify(token, secret, {
    algorithms: [JWT_ALGORITHM],
    audience,
    issuer: TOKEN_ISSUER,
  });

  if (
    typeof decoded === "string" ||
    typeof decoded.sub !== "string" ||
    decoded.iss !== TOKEN_ISSUER
  ) {
    throw new Error("Invalid authentication token");
  }

  return decoded;
}

export function generateStaffToken(userId: string): string {
  return signToken(userId, STAFF_SECRET, STAFF_AUDIENCE);
}

export function generateCustomerToken(userId: string): string {
  return signToken(userId, CUSTOMER_SECRET, CUSTOMER_AUDIENCE);
}

export function verifyStaffToken(token: string): jwt.JwtPayload {
  return verifyContextToken(token, STAFF_SECRET, STAFF_AUDIENCE);
}

export function verifyCustomerToken(token: string): jwt.JwtPayload {
  return verifyContextToken(token, CUSTOMER_SECRET, CUSTOMER_AUDIENCE);
}

// Backward-compatible name for existing staff authentication call sites.
export const generateToken = generateStaffToken;
