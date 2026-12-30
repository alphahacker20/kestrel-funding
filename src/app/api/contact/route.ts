import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email(),
  orderCode: z.string().trim().max(40).optional().default(""),
  topic: z.string().trim().max(40).optional().default("general"),
  message: z.string().trim().min(10).max(4000),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Check the form fields and try again." }, { status: 400 });
  }
  const d = parsed.data;
  await prisma.auditLog.create({
    data: {
      action: "contact.message",
      entity: d.email,
      entityId: d.orderCode || null,
      metadata: JSON.stringify({ name: d.name, topic: d.topic, message: d.message }),
    },
  });
  return NextResponse.json({ ok: true });
}
