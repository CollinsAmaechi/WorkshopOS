import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { authenticateStaff } from "../middleware/auth.middleware";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";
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

type MockResponse = {
  statusCode: number;
  body: unknown;
  status(code: number): MockResponse;
  json(body: unknown): MockResponse;
};

function runMiddleware(
  middleware: (req: Request, res: Response, next: NextFunction) => unknown,
  cookies: Record<string, string>
) {
  const req = { cookies } as unknown as Request;

  const mockResponse: MockResponse = {
    statusCode: 200,
    body: undefined,
    status(code: number) {
      mockResponse.statusCode = code;
      return mockResponse;
    },
    json(body: unknown) {
      mockResponse.body = body;
      return mockResponse;
    },
  };

  const res = mockResponse as unknown as Response;
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  return { req, res: mockResponse, nextCalled };
}

test("staff middleware rejects a customer token", () => {
  const token = generateCustomerToken("customer-user-id");
  const result = runMiddleware(authenticateStaff, { accessToken: token });

  assert.equal(result.nextCalled, false);
  assert.equal(result.res.statusCode, 401);
});

test("customer middleware rejects a staff token", () => {
  const token = generateStaffToken("staff-user-id");
  const result = runMiddleware(authenticateCustomer, { customerAccessToken: token });

  assert.equal(result.nextCalled, false);
  assert.equal(result.res.statusCode, 401);
});

test("staff middleware accepts only the staff cookie context", () => {
  const token = generateStaffToken("staff-user-id");
  const result = runMiddleware(authenticateStaff, { accessToken: token });

  assert.equal(result.nextCalled, true);
  assert.deepEqual(result.req.staff, { id: "staff-user-id" });
  assert.deepEqual(result.req.user, { id: "staff-user-id" });
  assert.equal(result.req.customer, undefined);
});

test("customer middleware accepts only the customer cookie context", () => {
  const token = generateCustomerToken("customer-user-id");
  const result = runMiddleware(authenticateCustomer, { customerAccessToken: token });

  assert.equal(result.nextCalled, true);
  assert.deepEqual(result.req.customer, { id: "customer-user-id" });
  assert.equal(result.req.staff, undefined);
  assert.equal(result.req.user, undefined);
});
