import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const event = await prisma.event.findUnique({ where: { id: params.id } });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  const tickets = await prisma.ticket.findMany({
    where: { eventId: params.id },
    select: {
      id: true, status: true, price: true,
      seat: { select: { seatLabel: true, row: true, number: true } },
    },
    orderBy: [{ status: "asc" }, { seat: { seatLabel: "asc" } }],
  });

  // purge expired holds
  const now = new Date();
  await prisma.hold.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.ticket.updateMany({
    where: { status: "held", holds: { none: {} } },
    data: { status: "available" },
  });

  return NextResponse.json({ event, tickets });
}
