import PublicSubpageShell from '@/components/client/PublicSubpageShell';
import PolicyDocumentView from '@/components/client/PolicyDocumentView';
import { houseRulesData } from '@/config/house-rules';

export default function RulesFallback() {
  return (
    <PublicSubpageShell heroKey="rules">
      <PolicyDocumentView
        badge="Venue Guidelines"
        title="House Rules"
        intro="On-site guidelines for venue care, room and pool use, guest conduct, and lost-and-found items at Zion Events Place."
        searchPlaceholder="Search house rules..."
        searchLabel="Search house rules"
        emptyTitle="No house rules found."
        categories={houseRulesData}
      />
    </PublicSubpageShell>
  );
}
