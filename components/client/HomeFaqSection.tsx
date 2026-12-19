'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { publicFaqs } from '@/config/public-faqs';
import styles from './HomeFaqSection.module.css';

const HOME_FAQ_IDS = ['faq-2', 'faq-4', 'faq-1', 'faq-5'] as const;

const HOME_FAQS = HOME_FAQ_IDS.map((id) => publicFaqs.find((item) => item.id === id)).filter(
  (item): item is (typeof publicFaqs)[number] => Boolean(item),
);

export default function HomeFaqSection() {
  const headingId = useId();
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  return (
    <section
      aria-labelledby={headingId}
      className="w-full border-t border-neutral-900/10 bg-transparent px-4 py-10 md:px-12 md:py-12"
    >
      <div className="mx-auto max-w-6xl">
        {/* Editorial Heading matching Our Spaces / Our Event Featured / Our Trusted Partners */}
        <div className="mb-8 flex w-full flex-col items-center overflow-hidden">
          <div
            className="group relative flex w-full min-w-0 cursor-default items-center justify-center gap-3 md:gap-6"
            data-motion="decorative"
          >
            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-r from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 motion-reduce:transition-none md:max-w-20 md:group-hover:max-w-40" />

            <h2
              id={headingId}
              className="max-w-full text-balance text-center font-serif text-[1.05rem] font-normal uppercase tracking-[0.08em] text-ink transition-all duration-700 ease-out group-hover:text-[var(--palette-client-section)] group-hover:drop-shadow-[0_1px_1px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] motion-reduce:transition-none min-[360px]:text-xl min-[360px]:tracking-[0.1em] sm:shrink-0 md:text-4xl md:tracking-[0.14em] md:group-hover:tracking-[0.17em]"
            >
              FREQUENTLY ASKED QUESTIONS
            </h2>

            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-l from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 motion-reduce:transition-none md:max-w-20 md:group-hover:max-w-40" />
          </div>
          <p className="mt-2 text-center font-sans text-base text-muted md:text-lg">
            Quick answers to help you plan your celebration with confidence.
          </p>
        </div>

        {/* Single Unified FAQ Container */}
        <div className={styles.container}>
          <div className={styles.list}>
            {HOME_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              const panelId = `home-faq-panel-${faq.id}`;
              return (
                <div key={faq.id} className={`${styles.row} ${isOpen ? styles.rowOpen : ''}`}>
                  <button
                    type="button"
                    className={styles.trigger}
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? panelId : undefined}
                    onClick={() => setOpenFaqId((current) => (current === faq.id ? null : faq.id))}
                  >
                    <span className={styles.question}>{faq.question}</span>
                    <span
                      className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}
                      aria-hidden="true"
                    >
                      <ChevronDown size={16} />
                    </span>
                  </button>

                  {isOpen ? (
                    <div id={panelId} className={styles.answerWrap}>
                      <p className={styles.answer}>{faq.answer}</p>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className={styles.footerBar}>
            <p className={styles.footerCopy}>
              Looking for details on packages, catering, or event-day guidelines?
            </p>
            <Link href="/faq" className={styles.viewAllBtn}>
              <span>View All FAQs</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
