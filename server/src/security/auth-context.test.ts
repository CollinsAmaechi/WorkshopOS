import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import {
  generateCustomerToken,
  generateToken,
  verifyCustomerToken,
  verifyToken,
} from "../utils/jwt";

const TEST_SECRET = "workshopos-test-master-secret-at-least-32-characters";

test("staff and customer JWT audiences are isolated", () => {
  const staffToken = generateToken("staff-user");
  const customerToken = generateCustomerToken("customer-user");

  assert.equal(verifyToken(staffToken).sub, "staff-user");
  assert.equal(verifyCustomerToken(customerToken).sub, "customer-user");
  assert.throws(() => verifyToken(customerToken));
  assert.throws(() => verifyCustomerToken(staffToken));
});

test("legacy staff tokens remain valid during the audience migration", () => {
  const legacyToken = jwt.sign(
    { sub: "legacy-staff-user" },
    TEST_SECRET,
    { algorithm: "HS256", expiresIn: "7d" },
  );

  assert.equal(verifyToken(legacyToken).sub, "legacy-staff-user");
  assert.throws(() => verifyCustomerToken(legacyToken));
});
