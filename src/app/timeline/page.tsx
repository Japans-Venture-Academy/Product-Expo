import { Card, Page } from "@/components/ui";
import { TIMELINE } from "@/content/timeline";

export default function TimelinePage() {
  return (
    <Page title="Timeline">
      <Card>
        <ol className="relative ml-2 border-l border-line">
          {TIMELINE.map((item) => (
            <li key={`${item.time}-${item.title}`} className="mb-5 ml-4 last:mb-0">
              <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full bg-brand-hot shadow-[0_0_12px_rgb(255_26_26/0.7)]" />
              <p className="font-mono text-[13px] font-medium tabular-nums text-brand-text">{item.time}</p>
              <p className="text-lg font-bold leading-snug tracking-[-0.01em]">{item.title}</p>
              {item.description && <p className="text-sm text-muted">{item.description}</p>}
            </li>
          ))}
        </ol>
      </Card>
    </Page>
  );
}
