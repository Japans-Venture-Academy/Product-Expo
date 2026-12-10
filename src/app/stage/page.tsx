import { Suspense } from "react";

import { Loading, Page } from "@/components/ui";
import { isAdmin } from "@/lib/admin-auth";
import { eventCode } from "@/lib/event-code.server";

import { AdminLogin } from "../admin/AdminLogin";
import { Stage } from "./Stage";

// The projector page (F5), for the organizers' laptop. Admin-only: it is the
// only page that shows the event code, so the code is read here on the server
// and handed to the page only after isAdmin() passes. The page itself is
// read-only; everything it shows comes from public polls.
async function StageGate() {
  if (!(await isAdmin())) return <AdminLogin />;
  return <Stage eventCode={eventCode()} />;
}

export default function StagePage() {
  // Reading cookies is request-time data, so it must sit inside Suspense
  // (Cache Components prerenders everything outside it).
  return (
    <Suspense fallback={<Page title="Stage"><Loading /></Page>}>
      <StageGate />
    </Suspense>
  );
}
