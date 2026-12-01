import { getShopContext } from "@/lib/shop-context";
import { getSupportNumbers } from "@/lib/support";
import LockedClient from "./LockedClient";

export const dynamic = "force-dynamic";

export default async function LockedPage() {
  const { shop } = await getShopContext();
  const numbers = await getSupportNumbers(
    shop?.support_phone ?? null,
    shop?.support_whatsapp ?? null,
  );
  return (
    <LockedClient
      supportPhone={numbers.phone}
      supportWhatsapp={numbers.whatsapp}
    />
  );
}
