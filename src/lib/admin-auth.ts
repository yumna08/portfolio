import { cookies } from "next/headers";

export async function isAdminAuthorized() {
  const cookieStore = await cookies();
  return Boolean(
    process.env.ADMIN_SECRET &&
      cookieStore.get("folio-admin-secret")?.value === process.env.ADMIN_SECRET,
  );
}
