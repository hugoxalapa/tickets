import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db";

export async function GET() {
  const e = await prisma.event.findFirst({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ eventId: e?.id ?? null });
}
