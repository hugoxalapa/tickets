import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  // Create Venue
  const venue = await prisma.venue.create({
    data: { name: "Teatro Central", address: "Calle Falsa 123" },
  });

  // Create Event
  const start = new Date();
  start.setDate(start.getDate() + 7);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

  const event = await prisma.event.create({
    data: {
      venueId: venue.id,
      name: "SEPTIHEMBRA - Noche de Comedia",
      startAt: start,
      endAt: end,
    },
  });

  // Seats: 5 filas x 10 asientos
  const seats = [];
  for (let r = 1; r <= 5; r++) {
    for (let n = 1; n <= 10; n++) {
      seats.push({
        eventId: event.id,
        row: `A${r}`,
        number: `${n}`,
        seatLabel: `A${r}-${n}`,
      });
    }
  }
  await prisma.seat.createMany({ data: seats });

  const allSeats = await prisma.seat.findMany({ where: { eventId: event.id } });
  // Create Tickets with price 250 MXN
  await prisma.ticket.createMany({
    data: allSeats.map(s => ({
      eventId: event.id,
      seatId: s.id,
      price: 25000 // cents
    })),
  });

  console.log("Seed completo: 1 venue, 1 event, 50 seats+tickets.");
}

main().then(() => prisma.$disconnect());
