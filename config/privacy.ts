import { BRAND } from './brand';
import type { PolicyCategory } from './policy-types';

export const privacyData: readonly PolicyCategory[] = [
  {
    category: 'Media & Event Privacy',
    sections: [
      {
        id: 'marketing',
        title: '1) MARKETING & SOCIAL MEDIA RELEASE',
        content: [
          'The Client grants Zion Events Place the right to use photographs and videos captured during the event for marketing and promotional purposes.',
          'Clients who prefer privacy must submit a written request at least fourteen (14) days before the event.',
        ],
      },
      {
        id: 'event-documentation',
        title: '2) VENUE INSPECTION & INCIDENT DOCUMENTATION',
        content: [
          'Zion Events Place may document venue condition, post-event inspections, or damages through photographs, videos, supplier reports, or written incident reports strictly for venue assessment, deposit reconciliation, and accountability.',
          'Inspection records are used only by authorized Zion Events Place personnel for booking administration and resolution of reported concerns.',
        ],
      },
    ],
  },
  {
    category: 'Client Information & Submissions',
    sections: [
      {
        id: 'booking-inquiry-data',
        title: '3) BOOKING, INQUIRY & OCULAR VISIT INFORMATION',
        content: [
          'When you submit an inquiry, book an event, arrange an ocular visit, or chat with Zeni, we collect only the details needed to assist you—such as your full name, email address, phone number, Facebook profile link, target event date, guest count, package preferences, and optional payment proof or visitor gate-check photo.',
          'This information is used strictly to verify date availability, coordinate your event or tour, process booking confirmation updates, and respond to your requests.',
          'Zion Events Place does not sell or rent client contact details to unrelated third parties.',
        ],
      },
      {
        id: 'client-media-submissions',
        title: '4) PHOTO SELECTIONS, PEGS & TESTIMONIES',
        content: [
          'Styling pegs, photo and video selections, coordination tracker entries, and supplier details shared during event planning are used solely to deliver your contracted event and media coverage.',
          'Client testimonies and accompanying photos submitted for our website are reviewed before publication and displayed only with your submission consent.',
        ],
      },
    ],
  },
  {
    category: 'Your Privacy Choices',
    sections: [
      {
        id: 'privacy-requests',
        title: '5) PRIVACY REQUESTS & CONTACT',
        content: [
          'To submit a 14-day written event privacy request, update your inquiry or booking contact details, or request removal of previously shared promotional media or testimonies, please reach our team directly.',
          `• Email: ${BRAND.contact.email}`,
          `• Phone: ${BRAND.contact.phone}`,
          `• Address: ${BRAND.address.full}`,
        ],
      },
    ],
  },
];
