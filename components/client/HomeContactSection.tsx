import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarCheck, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BRAND } from '@/config/brand';
import styles from './HomeContactSection.module.css';

export default function HomeContactSection() {
  return (
    <section
      aria-labelledby="home-contact-heading"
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
              id="home-contact-heading"
              className="shrink-0 text-center font-serif text-[1.05rem] font-normal uppercase tracking-[0.08em] text-ink transition-all duration-700 ease-out group-hover:text-[var(--palette-client-section)] group-hover:drop-shadow-[0_1px_1px_color-mix(in_srgb,var(--palette-ink)_22%,transparent)] motion-reduce:transition-none min-[360px]:text-xl min-[360px]:tracking-[0.1em] md:text-4xl md:tracking-[0.14em] md:group-hover:tracking-[0.17em]"
            >
              CONTACT US
            </h2>

            <div className="h-[1.5px] min-w-0 flex-1 bg-gradient-to-l from-transparent to-[var(--palette-client-section)]/75 opacity-70 transition-all duration-700 ease-out group-hover:to-[var(--palette-client-section)] group-hover:opacity-100 motion-reduce:transition-none md:max-w-20 md:group-hover:max-w-40" />
          </div>
          <p className="mt-2 text-center font-sans text-base text-muted md:text-lg">
            Reach our team to inquire about your date or schedule a private venue tour.
          </p>
        </div>

        {/* Single Unified Contact Container (3 balanced columns) */}
        <div className={styles.container}>
          <div className={styles.grid}>
            <div className={styles.cell}>
              <div className={styles.cellTop}>
                <span className={styles.iconBadge} aria-hidden="true">
                  <MapPin size={16} />
                </span>
                <h3 className={styles.cellTitle}>Location</h3>
              </div>
              <p className={styles.cellText}>{BRAND.address.full}</p>
              <a
                href={BRAND.maps.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.inlineLink}
              >
                <span>Get Directions</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>

            <div className={styles.cell}>
              <div className={styles.cellTop}>
                <span className={styles.iconBadge} aria-hidden="true">
                  <Phone size={16} />
                </span>
                <h3 className={styles.cellTitle}>Phone &amp; Email</h3>
              </div>
              <div className={styles.contactChannels}>
                <a href={BRAND.contact.phoneHref} className={styles.channelLink}>
                  <Phone size={14} className={styles.channelIcon} aria-hidden="true" />
                  <span>{BRAND.contact.phone}</span>
                </a>
                <a href={BRAND.contact.emailHref} className={styles.channelLink}>
                  <Mail size={14} className={styles.channelIcon} aria-hidden="true" />
                  <span>{BRAND.contact.email}</span>
                </a>
              </div>
              <p className={styles.cellSub}>Direct inquiries &amp; 24-hour email replies</p>
            </div>

            <div className={styles.cell}>
              <div className={styles.cellTop}>
                <span className={styles.iconBadge} aria-hidden="true">
                  <Clock size={16} />
                </span>
                <h3 className={styles.cellTitle}>Visiting Hours</h3>
              </div>
              <div className={styles.hoursList}>
                <p className={styles.hoursRow}>
                  <span className={styles.hoursDays}>Tue – Sat</span>
                  <span className={styles.hoursTime}>10:00 AM – 6:00 PM</span>
                </p>
                <p className={styles.hoursRow}>
                  <span className={styles.hoursDays}>Sunday</span>
                  <span className={styles.hoursTime}>2:00 PM – 6:00 PM</span>
                </p>
              </div>
              <p className={styles.cellSub}>Strictly by appointment</p>
            </div>
          </div>

          <div className={styles.footerBar}>
            <p className={styles.footerCopy}>
              Ready to plan your celebration or visit Zion Events Place in person?
            </p>
            <div className={styles.actionsRow}>
              <Link href="/booking?mode=ocular" className={styles.primaryCta}>
                <CalendarCheck size={16} aria-hidden="true" />
                <span>Book an Ocular Visit</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/contact#message-us" className={styles.secondaryCta}>
                <Mail size={15} aria-hidden="true" />
                <span>Send a Message</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
