import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/db";
import QRCode from "qrcode";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const t = await prisma.ticket.findUnique({ where: { id: params.id }, include: { seat: true, orderItem: { include: { order: true } } } });
  if (!t) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  if (t.status !== "sold" || !t.orderItem?.order) {
    return NextResponse.json({ error: "Ticket not sold" }, { status: 400 });
  }
  const payload = {
    ticketId: t.id,
    seat: t.seat.seatLabel,
    name: t.orderItem.order.customerName,
  };
  const dataUrl = await QRCode.toDataURL(JSON.stringify(payload));
  // Return PNG
  const base64 = dataUrl.split(",")[1];
  const buff = Buffer.from(base64, "base64");
  return new NextResponse(buff, { headers: { "Content-Type": "image/png" } });
}
