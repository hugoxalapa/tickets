'use client';

import { useEffect, useMemo, useState } from "react";

type Event = { id: string; name: string; startAt: string; endAt: string };
type Ticket = {
  id: string;
  status: "available" | "held" | "sold" | "canceled";
  price: number;
  seat: { seatLabel: string; row: string | null; number: string | null };
};

export default function Home() {
  const [event, setEvent] = useState<Event | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [holdTokens, setHoldTokens] = useState<string[]>([]);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // On mount: fetch first event id (seed creates one); in a real app you'd list events
  useEffect(() => {
    async function load() {
      const res = await fetch("/api/debug/first-event");
      const js = await res.json();
      if (js.eventId) {
        const seatRes = await fetch(`/api/events/${js.eventId}/seats`);
        const seatJs = await seatRes.json();
        setEvent(seatJs.event);
        setTickets(seatJs.tickets);
      }
    }
    load();
  }, []);

  const grouped = useMemo(() => {
    const byRow: Record<string, Ticket[]> = {};
    for (const t of tickets) {
      const row = t.seat.row || "Row";
      if (!byRow[row]) byRow[row] = [];
      byRow[row].push(t);
    }
    for (const row of Object.keys(byRow)) {
      byRow[row].sort((a,b) => (parseInt(a.seat.number||'0') - parseInt(b.seat.number||'0')));
    }
    return byRow;
  }, [tickets]);

  async function refresh() {
    if (!event) return;
    const seatRes = await fetch(`/api/events/${event.id}/seats`);
    const seatJs = await seatRes.json();
    setTickets(seatJs.tickets);
  }

  async function holdSeats() {
    if (!event) return;
    setLoading(true);
    const res = await fetch("/api/holds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: event.id,
        seatTicketIds: selected,
        customerName: name,
        email
      })
    });
    const js = await res.json();
    setLoading(false);
    if (js.results) {
      const tokens = js.results.filter((r: any) => r.holdToken).map((r: any) => r.holdToken);
      setHoldTokens(tokens);
    }
    await refresh();
  }

  async function createOrder() {
    setLoading(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ holdTokens, customerName: name, email })
    });
    const js = await res.json();
    setLoading(false);
    if (js.clientSecret) {
      setClientSecret(js.clientSecret);
      alert("Order created in test mode. Confirm payment in Stripe dashboard or via test Elements integration.");
    } else {
      alert("Error creating order: " + JSON.stringify(js));
    }
  }

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold">Ticketing MVP</h1>
      {event ? (
        <p className="mt-2">Evento: <strong>{event.name}</strong></p>
      ) : <p>Cargando evento...</p>}

      <div className="mt-4 grid gap-2">
        {Object.entries(grouped).map(([row, list]) => (
          <div key={row}>
            <div className="font-semibold">{row}</div>
            <div className="flex flex-wrap gap-2">
              {list.map(t => {
                const isSelected = selected.includes(t.id);
                const color =
                  t.status === "available" ? (isSelected ? "bg-blue-500 text-white" : "bg-gray-200")
                  : t.status === "held" ? "bg-yellow-300"
                  : t.status === "sold" ? "bg-red-400 text-white"
                  : "bg-gray-100";
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      if (t.status !== "available") return;
                      setSelected(s => isSelected ? s.filter(x=>x!==t.id) : [...s, t.id]);
                    }}
                    className={`px-2 py-1 rounded ${color}`}
                  >
                    {t.seat.seatLabel}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 border-t pt-4 grid gap-2">
        <input className="border p-2 rounded" placeholder="Nombre" value={name} onChange={e=>setName(e.target.value)} />
        <input className="border p-2 rounded" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        <div className="flex gap-2">
          <button disabled={loading || selected.length===0} onClick={holdSeats} className="bg-black text-white px-3 py-2 rounded">
            Apartar ({selected.length})
          </button>
          <button disabled={loading || holdTokens.length===0} onClick={createOrder} className="bg-green-600 text-white px-3 py-2 rounded">
            Comprar (crear orden)
          </button>
          <button onClick={refresh} className="px-3 py-2 border rounded">Actualizar</button>
        </div>
        {clientSecret && (
          <p className="text-sm">PaymentIntent ClientSecret creado. Integra Stripe Elements para cobrar en la misma página.</p>
        )}
      </div>
    </main>
  );
}
