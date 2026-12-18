import { ContentType } from '@prisma/client';
import PublicSubpageShell from '@/components/client/PublicSubpageShell';
import StructuredContentRenderer from '@/components/public-content/StructuredContentRenderer';
import { listPublishedContent } from '@/services/public-content/content.service';
import PrivacyFallback from './_components/PrivacyFallback';

export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const items = await listPublishedContent(ContentType.PRIVACY);
  if (!items.length) return <PrivacyFallback />;

  return (
    <PublicSubpageShell heroKey="privacy">
      <section className="mx-auto w-full max-w-5xl px-6 py-16 md:py-24">
        {items.map((item) => (
          <StructuredContentRenderer
            key={item.id}
            type={item.type}
            payload={item.version?.payload}
          />
        ))}
      </section>
    </PublicSubpageShell>
  );
}
