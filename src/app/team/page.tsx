import { Card, Page } from "@/components/ui";
import { TEAM } from "@/content/team";

export default function TeamPage() {
  return (
    <Page title="Organizing team">
      {TEAM.map((member) => (
        <Card key={member.name}>
          <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-brand-text">{member.role}</p>
          <p className="mt-2 text-xl font-bold tracking-[-0.02em]">{member.name}</p>
          {member.bio && <p className="mt-2 text-sm leading-relaxed text-muted">{member.bio}</p>}
        </Card>
      ))}
    </Page>
  );
}
