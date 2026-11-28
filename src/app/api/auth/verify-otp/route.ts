import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/email";
import { consumeOtp, type OtpPurpose } from "@/lib/otp";
import { publicUser } from "@/lib/password";
import { getSession } from "@/lib/session";

const CONSUME_ERRORS: Record<"bad_format" | "not_found" | "expired" | "mismatch", string> = {
  bad_format: "Enter the 6-digit OTP from your email",
  not_found: "No OTP found. Please log in again to get a new code",
  expired: "OTP expired. Please request a new code",
  mismatch: "Incorrect OTP. Check the latest email and try again",
};

export async function POST(req: NextRequest) {
  try {
    const { email, purpose, code } = await req.json();
    const cleanEmail = (email || "").trim().toLowerCase();
    const otpPurpose: OtpPurpose = purpose === "signup" || purpose === "login" ? purpose : "login";

    if (!cleanEmail || !code) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 });
    }

    const session = await getSession();
    const pending = session.pendingSignup;
    if (otpPurpose === "signup" && (!pending || pending.email !== cleanEmail || pending.expiresAt < Date.now())) {
      return NextResponse.json({ error: "Your signup session expired. Please fill the signup form again." }, { status: 400 });
    }

    const result = await consumeOtp(cleanEmail, otpPurpose, String(code));
    if (!result.ok) {
      console.warn("[auth/verify-otp]", result.reason, cleanEmail);
      const msg =
        otpPurpose === "signup" && result.reason === "not_found"
          ? "No OTP found. Please request a new code"
          : CONSUME_ERRORS[result.reason];
      return NextResponse.json({ error: msg, reason: result.reason }, { status: 400 });
    }

    let user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (otpPurpose === "signup") {
      if (user) {
        session.pendingSignup = undefined;
        await session.save();
        return NextResponse.json({ error: "An account already exists with this email. Please log in." }, { status: 409 });
      }
      user = await prisma.user.create({
        data: { name: pending!.name, email: cleanEmail, passwordHash: pending!.passwordHash },
      });
      session.pendingSignup = undefined;
      sendWelcomeEmail(user).catch((e) => console.error("[auth/verify-otp] welcome email", e));
    }
    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    session.userId = user.id;
    session.pendingOtpEmail = undefined;
    await session.save();

    return NextResponse.json({ success: true, user: publicUser(user) });
  } catch (err) {
    console.error("[auth/verify-otp]", err);
    const msg = err instanceof Error ? err.message : String(err);
    if (/otpcode|otp_code|does not exist|unknown arg/i.test(msg)) {
      return NextResponse.json(
        {
          error: "OTP database table is missing. On the server run: npx prisma db push && npm run build && pm2 reload",
          reason: "db_schema",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "OTP verification failed. Please try again." }, { status: 500 });
  }
}
