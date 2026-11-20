import jwt, { Secret, SignOptions } from "jsonwebtoken";

const JWT_SECRET: Secret = process.env.JWT_SECRET || "";

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing from environment variables");
}

export function generateToken(userId: string): string {
  const options: SignOptions = { expiresIn: "7d" };
  return jwt.sign({ sub: userId }, JWT_SECRET, options);
}

export function generateCustomerToken(userId: string): string {
  const options: SignOptions = { expiresIn: "7d" };
  return jwt.sign({ sub: userId, tokenType: "customer" }, JWT_SECRET, options);
}

export function verifyToken(token: string): jwt.JwtPayload {
  const decoded = jwt.verify(token, JWT_SECRET);

  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new Error("Invalid authentication token");
  }

  return decoded;
}
