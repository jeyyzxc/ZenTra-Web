'use client';

import PolicyDocumentView from '@/components/client/PolicyDocumentView';
import { policiesData } from '@/config/policies';

export default function PoliciesClient() {
  return (
    <PolicyDocumentView
      badge="Important Guidelines"
      title="Event & Venue Policies"
      searchPlaceholder="Search policies..."
      searchLabel="Search event and venue policies"
      emptyTitle="No policies found."
      categories={policiesData}
    />
  );
}
