import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/db";
import { stripe } from "@/src/lib/stripe";

const Body = z.object({
  holdTokens: z.array(z.string()).min(1),
  customerName: z.string().min(2),
  email: z.string().email(),
});

export async function POST(req: Request) {
  const data = Body.safeParse(await req.json());
  if (!data.success) return NextResponse.json({ error: data.error.flatten() }, { status: 400 });
  const { holdTokens, customerName, email } = data.data;

  // Validate holds (not expired) and collect tickets
  const now = new Date();
  const holds = await prisma.hold.findMany({
    where: { holdToken: { in: holdTokens }, expiresAt: { gt: now } },
    include: { ticket: true },
  });
  if (holds.length !== holdTokens.length) {
    return NextResponse.json({ error: "Some holds are invalid or expired." }, { status: 400 });
  }

  const total = holds.reduce((sum, h) => sum + h.ticket.price, 0);

  // Create order pending
  const order = await prisma.order.create({
    data: { customerName, email, total, status: "pending" }
  });

  // Attach items
  for (const h of holds) {
    await prisma.orderItem.create({
      data: { orderId: order.id, ticketId: h.ticketId, price: h.ticket.price }
    });
  }

  // Create PaymentIntent (MXN)
  const pi = await stripe.paymentIntents.create({
    amount: total,
    currency: "mxn",
    receipt_email: email,
    metadata: { orderId: order.id },
  });

  await prisma.order.update({ where: { id: order.id }, data: { paymentIntentId: pi.id } });
  return NextResponse.json({ orderId: order.id, clientSecret: pi.client_secret });
}
