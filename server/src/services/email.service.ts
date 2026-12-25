import { Role } from "@prisma/client";
import { prisma } from "../config/database";

export type WorkflowEmail = {
  to: string | string[];
  subject: string;
  heading: string;
  message: string;
  details?: Array<{ label: string; value: string }>;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
}

export async function sendWorkflowEmail(email: WorkflowEmail): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    console.warn("Workflow email skipped: RESEND_API_KEY or EMAIL_FROM is not configured.");
    return false;
  }

  const recipients = [...new Set(
    (Array.isArray(email.to) ? email.to : [email.to])
      .map((address) => address.trim().toLowerCase())
      .filter(Boolean)
  )];

  if (recipients.length === 0) return false;

  const details = (email.details ?? [])
    .map(({ label, value }) => `<tr><td style="padding:8px 12px;color:#6b706c;font-size:13px;">${escapeHtml(label)}</td><td style="padding:8px 12px;color:#292d2b;font-size:13px;font-weight:600;">${escapeHtml(value)}</td></tr>`)
    .join("");

  const html = `<!doctype html><html><body style="margin:0;background:#f7f3ea;padding:32px 16px;font-family:Arial,sans-serif;color:#292d2b;"><div style="max-width:600px;margin:0 auto;background:#fffdf8;border:1px solid #ded8cc;border-radius:12px;overflow:hidden;"><div style="padding:24px 28px;background:#28594c;color:#ffffff;font-size:18px;font-weight:700;">WorkshopOS</div><div style="padding:28px;"><h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;">${escapeHtml(email.heading)}</h1><p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#555b56;">${escapeHtml(email.message)}</p>${details ? `<table style="width:100%;border-collapse:collapse;background:#f7f3ea;border-radius:8px;">${details}</table>` : ""}<p style="margin:24px 0 0;color:#777d77;font-size:12px;">This is an automated update from WorkshopOS. Please do not reply to this email.</p></div></div></body></html>`;
  const text = [
    email.heading,
    email.message,
    ...(email.details ?? []).map(({ label, value }) => `${label}: ${value}`),
    "",
    "This is an automated update from WorkshopOS.",
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: email.subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("WorkshopOS email delivery failed:", response.status, errorBody);
      return false;
    }

    const result = await response.json().catch(() => null) as { id?: string } | null;
    console.info("WorkshopOS email accepted by Resend:", result?.id ?? "message id unavailable");
    return true;
  } catch (error) {
    console.error("WorkshopOS email delivery error:", error);
    return false;
  }
}

export async function getWorkshopRoleEmails(workshopId: string, roles: Role[]) {
  const members = await prisma.workshopMembership.findMany({
    where: { workshopId, role: { in: roles } },
    select: { user: { select: { email: true } } },
  });

  return [...new Set(members.map(({ user }) => user.email).filter(Boolean))];
}

export async function getUserEmail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  return user?.email ?? null;
}

export async function sendWorkshopRoleEmail(
  workshopId: string,
  roles: Role[],
  email: Omit<WorkflowEmail, "to">
) {
  const recipients = await getWorkshopRoleEmails(workshopId, roles);
  await sendWorkflowEmail({ ...email, to: recipients });
}

export async function sendLoginAlert(
  user: { email: string; name: string },
  context: { ipAddress?: string; userAgent?: string }
) {
  await sendWorkflowEmail({
    to: user.email,
    subject: "New sign-in to your WorkshopOS account",
    heading: "A new sign-in was detected",
    message: `Hello ${user.name}, your WorkshopOS account was just accessed. If this was you, no action is needed. If you do not recognise this activity, reset your password and contact your workshop owner if necessary.`,
    details: [
      { label: "Time (UTC)", value: new Date().toISOString() },
      { label: "IP address", value: context.ipAddress || "Unavailable" },
      { label: "Browser / device", value: context.userAgent || "Unavailable" },
    ],
  });
}
