import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/db";
import { withTicketLock } from "@/src/lib/locks";

const Body = z.object({
  eventId: z.string(),
  seatTicketIds: z.array(z.string()).min(1),
  customerName: z.string().min(2),
  email: z.string().email(),
});
const HOLD_MINUTES = 10;

export async function POST(req: Request) {
  const data = Body.safeParse(await req.json());
  if (!data.success) return NextResponse.json({ error: data.error.flatten() }, { status: 400 });
  const { eventId, seatTicketIds, customerName, email } = data.data;

  const results: any[] = [];
  for (const ticketId of seatTicketIds) {
    const r = await withTicketLock(ticketId, async () => {
      const t = await prisma.ticket.findUnique({ where: { id: ticketId } });
      if (!t || t.eventId !== eventId) throw new Error("Invalid ticket");
      if (t.status !== "available") throw new Error("Not available");

      const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60 * 1000);
      const hold = await prisma.hold.create({
        data: {
          ticketId,
          customerName,
          email,
          expiresAt,
          holdToken: `hold_${Math.random().toString(36).slice(2)}`,
        },
      });
      await prisma.ticket.update({ where: { id: ticketId }, data: { status: "held" } });
      return { ticketId, holdToken: hold.holdToken, expiresAt };
    }).catch(e => ({ ticketId, error: e.message }));

    results.push(r);
  }
  return NextResponse.json({ results, holdMinutes: HOLD_MINUTES });
}
