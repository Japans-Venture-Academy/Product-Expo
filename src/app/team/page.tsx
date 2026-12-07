import { Card, mutedClass, Page } from "@/components/ui";
import { TEAM } from "@/content/team";

export default function TeamPage() {
  return (
    <Page title="Organizing team">
      {TEAM.map((member) => (
        <Card key={member.name}>
          <p className="text-lg font-bold">{member.name}</p>
          <p className="text-sm font-medium text-jva-text">{member.role}</p>
          {member.bio && <p className={`mt-2 text-sm ${mutedClass}`}>{member.bio}</p>}
        </Card>
      ))}
    </Page>
  );
}
