import AdminPanel from "@/components/AdminPanel";
import { getPortfolio } from "@/lib/portfolio-store";
import { cookies } from "next/headers";

export default async function AdminPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("folio-admin-secret")?.value;
  const authorized = Boolean(process.env.ADMIN_SECRET && token === process.env.ADMIN_SECRET);

  const portfolio = await getPortfolio();

  return (
    <AdminPanel
      initialPortfolio={portfolio}
      authorized={authorized}
      adminConfigured={Boolean(process.env.ADMIN_SECRET)}
    />
  );
}