import { Card, Page } from "@/components/ui";
import { TEAM } from "@/content/team";

export default function TeamPage() {
  return (
    <Page title="Organizing team">
      {TEAM.map((member) => (
        <Card key={member.name}>
          <p className="font-semibold">{member.name}</p>
          <p className="text-sm text-gray-600">{member.role}</p>
          {member.bio && <p className="mt-2 text-sm text-gray-700">{member.bio}</p>}
        </Card>
      ))}
    </Page>
  );
}
