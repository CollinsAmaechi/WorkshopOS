import jwt, { Secret, SignOptions } from "jsonwebtoken";

const JWT_SECRET: Secret = process.env.JWT_SECRET || "";

if (typeof JWT_SECRET !== "string" || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be configured and contain at least 32 characters");
}

const JWT_ALGORITHM = "HS256" as const;

export function generateToken(userId: string): string {
  const options: SignOptions = {
    algorithm: JWT_ALGORITHM,
    expiresIn: "7d",
  };

  return jwt.sign({ sub: userId }, JWT_SECRET, options);
}

export function verifyToken(token: string): jwt.JwtPayload {
  const decoded = jwt.verify(token, JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
  });

  if (
    typeof decoded === "string" ||
    typeof decoded.sub !== "string" ||
    decoded.sub.length === 0
  ) {
    throw new Error("Invalid authentication token");
  }

  return decoded;
}
