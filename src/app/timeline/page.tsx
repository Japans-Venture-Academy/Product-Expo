import { TimelineFlight } from "@/components/TimelineFlight";
import { Card, Page } from "@/components/ui";

export default function TimelinePage() {
  return (
    <Page title="Timeline">
      <Card>
        <TimelineFlight />
      </Card>
    </Page>
  );
}
