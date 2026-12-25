import jwt, { Secret, SignOptions } from "jsonwebtoken";

const JWT_SECRET: Secret = process.env.JWT_SECRET || "";

if (typeof JWT_SECRET !== "string" || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be configured and contain at least 32 characters");
}

const JWT_ALGORITHM = "HS256" as const;
const STAFF_AUDIENCE = "workshopos-staff";
const CUSTOMER_AUDIENCE = "workshopos-customer";

function signContextToken(userId: string, audience: string, sessionVersion?: number): string {
  const options: SignOptions = {
    algorithm: JWT_ALGORITHM,
    audience,
    expiresIn: "7d",
  };
  return jwt.sign({ sub: userId, ...(sessionVersion !== undefined ? { sv: sessionVersion } : {}) }, JWT_SECRET, options);
}

function verifyContextToken(token: string, audience: string): jwt.JwtPayload {
  const decoded = jwt.verify(token, JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
    audience,
  });
  if (typeof decoded === "string" || typeof decoded.sub !== "string" || !decoded.sub) {
    throw new Error("Invalid authentication token");
  }
  return decoded;
}

export function generateToken(userId: string): string {
  return signContextToken(userId, STAFF_AUDIENCE);
}

export function generateCustomerToken(userId: string, sessionVersion = 0): string {
  return signContextToken(userId, CUSTOMER_AUDIENCE, sessionVersion);
}

export function verifyToken(token: string): jwt.JwtPayload {
  // Keep existing staff sessions valid, but never accept a customer-audience token.
  const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
  if (
    typeof decoded === "string" ||
    typeof decoded.sub !== "string" ||
    !decoded.sub ||
    (decoded.aud !== undefined &&
      decoded.aud !== STAFF_AUDIENCE)
  ) {
    throw new Error("Invalid staff authentication token");
  }
  return decoded;
}

export function verifyCustomerToken(token: string): jwt.JwtPayload {
  return verifyContextToken(token, CUSTOMER_AUDIENCE);
}
