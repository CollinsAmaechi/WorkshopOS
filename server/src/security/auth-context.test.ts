import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import {
  generateCustomerToken,
  generateStaffToken,
  verifyCustomerToken,
  verifyStaffToken,
} from "../utils/jwt";

test("staff tokens verify only in the staff authentication context", () => {
  const token = generateStaffToken("staff-user-id");

  assert.equal(verifyStaffToken(token).sub, "staff-user-id");
  assert.throws(() => verifyCustomerToken(token));
});

test("customer tokens verify only in the customer authentication context", () => {
  const token = generateCustomerToken("customer-user-id");

  assert.equal(verifyCustomerToken(token).sub, "customer-user-id");
  assert.throws(() => verifyStaffToken(token));
});

test("staff and customer tokens carry distinct audiences", () => {
  const staffToken = jwt.decode(generateStaffToken("staff-user-id"));
  const customerToken = jwt.decode(generateCustomerToken("customer-user-id"));

  assert.equal(typeof staffToken, "object");
  assert.equal(typeof customerToken, "object");

  if (typeof staffToken !== "object" || staffToken === null) {
    throw new Error("Staff token payload was not decoded");
  }
  if (typeof customerToken !== "object" || customerToken === null) {
    throw new Error("Customer token payload was not decoded");
  }

  assert.equal(staffToken.aud, "workshopos-staff");
  assert.equal(customerToken.aud, "workshopos-customer");
  assert.equal(staffToken.iss, "workshopos-api");
  assert.equal(customerToken.iss, "workshopos-api");
});
