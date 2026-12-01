import { listTickets } from "@/lib/data";
import { getShopContext } from "@/lib/shop-context";
import { getSupportNumbers } from "@/lib/support";
import SupportClient from "./SupportClient";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const tickets = await listTickets(shop.id);
  const numbers = await getSupportNumbers(shop.support_phone, shop.support_whatsapp);
  return (
    <SupportClient
      shopId={shop.id}
      senderName={profile?.full_name ?? ""}
      tickets={tickets}
      supportPhone={numbers.phone}
      supportWhatsapp={numbers.whatsapp}
    />
  );
}
