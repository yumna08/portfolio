import { headers } from "next/headers";
import { notFound } from "next/navigation";
import AdminPanel from "@/components/AdminPanel";
import { defaultProfile } from "@/data/profile";
import { isAdminAuthorized } from "@/lib/admin-auth";
import {
  ADMIN_GATE_HEADER,
  getConfiguredAdminPanelPath,
  verifyAdminGateToken,
} from "@/lib/admin-route";
import { getCmsDocument, getStorageDiagnostics } from "@/lib/cms-store";
import { queryMessages } from "@/lib/messages-store";
import { normalizePortfolioProfile, type CmsDocument } from "@/lib/portfolio-schema";

export const dynamic = "force-dynamic";

function buildUnauthenticatedShell(): CmsDocument {
  const placeholder = normalizePortfolioProfile(defaultProfile);
  return {
    version: 1,
    updatedAt: "",
    publishedAt: null,
    draft: placeholder,
    published: placeholder,
    activityLog: [],
  };
}

export default async function AdminPage() {
  const configuredAdminPath = getConfiguredAdminPanelPath();
  const gateHeader = (await headers()).get(ADMIN_GATE_HEADER);
  if (!verifyAdminGateToken(gateHeader, configuredAdminPath)) {
    notFound();
  }

  const authorized = await isAdminAuthorized();

  if (!authorized) {
    return (
      <AdminPanel
        initialCms={buildUnauthenticatedShell()}
        initialStorage={{
          backend: "local-filesystem",
          writable: false,
          cmsStorage: "local-filesystem",
          uploadsStorage: "local-filesystem-only",
          durableUploads: false,
          serverlessDetected: false,
        }}
        initialMessageStats={{ total: 0, unreadCount: 0 }}
        authorized={false}
        adminConfigured={Boolean(process.env.ADMIN_SECRET)}
      />
    );
  }

  const [cms, storage, msgSummary] = await Promise.all([
    getCmsDocument(),
    getStorageDiagnostics(),
    queryMessages({ page: 1, pageSize: 1 }),
  ]);

  return (
    <AdminPanel
      initialCms={cms}
      initialStorage={storage}
      initialMessageStats={{
        total: msgSummary.totalAll,
        unreadCount: msgSummary.unreadCount,
      }}
      authorized={true}
      adminConfigured={Boolean(process.env.ADMIN_SECRET)}
    />
  );
}
