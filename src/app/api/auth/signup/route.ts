import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { issueOtp } from "@/lib/otp";
import { hashPassword, isValidEmail } from "@/lib/password";
import { getSession } from "@/lib/session";

const PENDING_TTL_MS = 30 * 60 * 1000;

// Step 1 of signup: check the details and email a 6-digit OTP.
// The account is created in /api/auth/verify-otp (purpose "signup") once the code is correct.
export async function POST(req: NextRequest) {
  try {
    const { name, email, password } = await req.json();
    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      return NextResponse.json({ error: "Name, email and password are required" }, { status: 400 });
    }
    if (!isValidEmail(cleanEmail)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return NextResponse.json({ error: "An account already exists with this email. Please log in." }, { status: 409 });
    }

    const otp = await issueOtp(cleanEmail, "signup");
    if (!otp.ok) {
      return NextResponse.json({ error: otp.error }, { status: otp.status });
    }

    const session = await getSession();
    session.pendingSignup = {
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      expiresAt: Date.now() + PENDING_TTL_MS,
    };
    await session.save();

    return NextResponse.json({
      success: true,
      otpRequired: true,
      needsOtp: true,
      email: cleanEmail,
      purpose: "signup",
      emailSent: !otp.warning && !("reused" in otp && otp.reused),
      warning: otp.warning,
      reused: "reused" in otp ? otp.reused : false,
    });
  } catch (err) {
    console.error("[auth/signup]", err);
    return NextResponse.json({ error: "Sign up failed. Please try again." }, { status: 500 });
  }
}
