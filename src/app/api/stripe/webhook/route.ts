import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/src/lib/stripe";
import { prisma } from "@/src/lib/db";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) return NextResponse.json({ error: "Missing webhook secret" }, { status: 400 });

  const rawBody = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, secret);
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook signature verification failed: ${err.message}` }, { status: 400 });
  }

  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object as any;
    const orderId = pi.metadata?.orderId;
    if (orderId) {
      const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (order && order.status !== "paid") {
        // Mark tickets sold, delete holds, set order paid
        const ticketIds = order.items.map(i => i.ticketId);
        await prisma.ticket.updateMany({ where: { id: { in: ticketIds } }, data: { status: "sold" } });
        await prisma.hold.deleteMany({ where: { ticketId: { in: ticketIds } } });
        await prisma.order.update({ where: { id: orderId }, data: { status: "paid" } });
      }
    }
  }

  return NextResponse.json({ received: true });
}

export const config = {
  api: { bodyParser: false }
} as any;
