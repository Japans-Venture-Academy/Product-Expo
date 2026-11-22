import { Card, Page } from "@/components/ui";
import { TIMELINE } from "@/content/timeline";

export default function TimelinePage() {
  return (
    <Page title="Timeline">
      <Card>
        <ol className="relative ml-2 border-l border-gray-200">
          {TIMELINE.map((item) => (
            <li key={`${item.time}-${item.title}`} className="mb-5 ml-4 last:mb-0">
              <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-indigo-500" />
              <p className="text-sm font-semibold text-indigo-600">{item.time}</p>
              <p className="font-medium">{item.title}</p>
              {item.description && <p className="text-sm text-gray-600">{item.description}</p>}
            </li>
          ))}
        </ol>
      </Card>
    </Page>
  );
}
