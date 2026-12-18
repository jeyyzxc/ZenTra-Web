import PublicSubpageShell from '@/components/client/PublicSubpageShell';
import PolicyDocumentView from '@/components/client/PolicyDocumentView';
import { privacyData } from '@/config/privacy';

export default function PrivacyFallback() {
  return (
    <PublicSubpageShell heroKey="privacy">
      <PolicyDocumentView
        badge="Your Privacy"
        title="Privacy Policy"
        intro="How Zion Events Place handles event media release preferences, venue documentation, and client booking or inquiry details."
        searchPlaceholder="Search privacy policy..."
        searchLabel="Search privacy policy"
        emptyTitle="No privacy sections found."
        categories={privacyData}
      />
    </PublicSubpageShell>
  );
}
