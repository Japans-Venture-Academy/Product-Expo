import { Suspense } from "react";

import { Loading, Page } from "@/components/ui";
import { isAdmin } from "@/lib/admin-auth";

import { AdminLogin } from "./AdminLogin";
import { AdminPanel } from "./AdminPanel";

// Showing the login form vs the panel is only UX. The real protection is the
// cookie check inside every admin server action (src/actions/admin.ts).
async function AdminGate() {
  return (await isAdmin()) ? <AdminPanel /> : <AdminLogin />;
}

export default function AdminPage() {
  // Reading cookies is request-time data, so it must sit inside Suspense
  // (Cache Components prerenders everything outside it).
  return (
    <Suspense fallback={<Page title="Admin"><Loading /></Page>}>
      <AdminGate />
    </Suspense>
  );
}
