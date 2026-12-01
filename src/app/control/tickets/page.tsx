import { listShops, listTickets } from "@/lib/data";
import TicketsClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlTicketsPage() {
  let tickets: Awaited<ReturnType<typeof listTickets>> = [];
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  try {
    [tickets, shops] = await Promise.all([listTickets(), listShops()]);
  } catch {
    tickets = [];
    shops = [];
  }
  return <TicketsClient tickets={tickets} shops={shops} />;
}
