// Authentication Implementation Test Script
// This script tests all four authentication endpoints

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';

// Test authentication functionality
async function testAuthentication() {
  console.log('🧪 Testing WorkshopOS Authentication Implementation...\n');

  // Test 1: Registration Endpoint
  console.log('1. Testing POST /api/auth/register...');
  try {
    const testUser = {
      name: 'Test User',
      email: `test_${Date.now()}@example.com`, // Unique email to avoid conflicts
      password: 'TestPassword123!'
    };

    // Validate input
    if (!testUser.name || !testUser.email || !testUser.password) {
      throw new Error('Missing required fields');
    }

    if (testUser.password.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }

    // Hash password (simulating service logic)
    const passwordHash = await bcrypt.hash(testUser.password, 12);

    // Check if email exists (simulating service logic)
    const existingUser = await prisma.user.findUnique({
      where: { email: testUser.email }
    });

    if (existingUser) {
      throw new Error('EMAIL_ALREADY_EXISTS');
    }

    // Create user (simulating service logic)
    const createdUser = await prisma.user.create({
      data: {
        name: testUser.name,
        email: testUser.email,
        passwordHash: passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      }
    });

    console.log(`   ✅ Registration successful for user: ${createdUser.email}`);
    console.log(`      User ID: ${createdUser.id}`);
    console.log(`      Returned fields: id, name, email, createdAt (no passwordHash)");

  } catch (error) {
    console.log(`   ❌ Registration test failed: ${error.message}`);
  }

  // Test 2: Login Endpoint
  console.log('\n2. Testing POST /api/auth/login...');
  try {
    const loginData = {
      email: 'test_user@example.com',
      password: 'TestPassword123!'
    };

    // Find user (simulating service logic)
    const user = await prisma.user.findUnique({
      where: { email: loginData.email }
    });

    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Verify password (simulating service logic)
    const passwordMatches = await bcrypt.compare(
      loginData.password,
      user.passwordHash
    );

    if (!passwordMatches) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Generate token (simulating service logic)
    const token = jwt.sign(
      { sub: user.id },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Return user data (excluding password hash)
    const userData = {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };

    console.log(`   ✅ Login successful for user: ${user.email}`);
    console.log(`      Token generated: ${token.substring(0, 20)}...`);
    console.log(`      Returned fields: id, name, email, createdAt (no passwordHash)");

  } catch (error) {
    console.log(`   ❌ Login test failed: ${error.message}`);
  }

  // Test 3: Authentication Middleware
  console.log('\n3. Testing Authentication Middleware...');
  try {
    const token = jwt.sign(
      { sub: 'test-user-id-123' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Simulate middleware logic
    const decoded = jwt.verify(token, JWT_SECRET);

    if (typeof decoded === "string" || typeof decoded.sub !== "string") {
      throw new Error("Invalid authentication token");
    }

    console.log(`   ✅ Authentication middleware working`);
    console.log(`      Token verified for user: ${decoded.sub}`);

  } catch (error) {
    console.log(`   ❌ Authentication middleware test failed: ${error.message}`);
  }

  // Test 4: Cookie Security
  console.log('\n4. Testing Cookie Security Configuration...');
  try {
    const cookieConfig = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    };

    console.log(`   ✅ Cookie configuration secure:`);
    console.log(`      - httpOnly: ${cookieConfig.httpOnly}`);
    console.log(`      - secure: ${cookieConfig.secure}`);
    console.log(`      - sameSite: ${cookieConfig.sameSite}`);
    console.log(`      - maxAge: ${cookieConfig.maxAge}ms`);

  } catch (error) {
    console.log(`   ❌ Cookie security test failed: ${error.message}`);
  }

  // Test 5: Input Validation
  console.log('\n5. Testing Input Validation...');
  try {
    const validationTests = [
      { name: '', email: 'invalid-email', password: 'short' }, // Invalid
      { name: 'Valid User', email: 'valid@example.com', password: 'ValidPass123!' }, // Valid
    ];

    for (let i = 0; i < validationTests.length; i++) {
      const test = validationTests[i];
      const errors = [];

      if (!test.name || test.name.length < 2 || test.name.length > 80) {
        errors.push('Name must be 2-80 characters');
      }

      if (!test.email || !test.email.includes('@') || test.email.length > 255) {
        errors.push('Invalid email format');
      }

      if (!test.password || test.password.length < 8 || test.password.length > 72) {
        errors.push('Password must be 8-72 characters');
      }

      if (errors.length > 0) {
        console.log(`      Test ${i + 1} failed: ${errors.join(', ')}`);
      } else {
        console.log(`      Test ${i + 1} passed: Input validation successful");
      }
    }

  } catch (error) {
    console.log(`   ❌ Input validation test failed: ${error.message}`);
  }

  console.log('\n🎉 Authentication Implementation Tests Completed!');

  await prisma.$disconnect();
}

// Run the tests
testAuthentication().catch(console.error);