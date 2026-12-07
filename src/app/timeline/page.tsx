import { Card, mutedClass, Page } from "@/components/ui";
import { TIMELINE } from "@/content/timeline";

export default function TimelinePage() {
  return (
    <Page title="Timeline">
      <Card>
        <ol className="relative ml-2 border-l border-transparent [border-image:linear-gradient(to_bottom,var(--color-jva),rgba(233,29,29,0.25),rgba(255,255,255,0.08))_1]">
          {TIMELINE.map((item) => (
            <li key={`${item.time}-${item.title}`} className="relative mb-6 ml-5 last:mb-0">
              <span
                aria-hidden="true"
                className="absolute -left-[26.5px] top-1.5 h-3 w-3 rounded-full border-2 border-canvas bg-jva-hi shadow-[0_0_10px_rgba(255,40,30,0.8)]"
              />
              <p className="font-mono text-xs font-medium tracking-wide text-jva-text">{item.time}</p>
              <p className="mt-0.5 font-bold">{item.title}</p>
              {item.description && <p className={`mt-0.5 text-sm ${mutedClass}`}>{item.description}</p>}
            </li>
          ))}
        </ol>
      </Card>
    </Page>
  );
}
