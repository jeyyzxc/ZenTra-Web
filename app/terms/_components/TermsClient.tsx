'use client';

import PolicyDocumentView from '@/components/client/PolicyDocumentView';
import { termsData } from '@/config/terms';

export default function TermsClient() {
  return (
    <PolicyDocumentView
      badge="Important Guidelines"
      title="Terms & Conditions"
      searchPlaceholder="Search terms..."
      searchLabel="Search terms and conditions"
      emptyTitle="No terms found."
      categories={termsData}
    />
  );
}
