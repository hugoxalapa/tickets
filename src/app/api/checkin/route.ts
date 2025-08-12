import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/db";

const Body = z.object({
  ticketId: z.string(),
});

export async function POST(req: Request) {
  const data = Body.safeParse(await req.json());
  if (!data.success) return NextResponse.json({ error: data.error.flatten() }, { status: 400 });
  const { ticketId } = data.data;

  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, include: { checkins: true } });
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (ticket.status !== "sold") return NextResponse.json({ error: "Ticket not valid" }, { status: 400 });
  if (ticket.checkins.length > 0) return NextResponse.json({ error: "Already checked-in" }, { status: 400 });

  await prisma.checkin.create({ data: { ticketId } });
  return NextResponse.json({ ok: true });
}
