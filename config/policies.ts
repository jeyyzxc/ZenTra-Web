import type { PolicyCategory } from './policy-types';

export const policiesData: readonly PolicyCategory[] = [
  {
    category: 'Cancellations & Booking',
    sections: [
      {
        id: 'cancellation',
        title: '1) CANCELLATION & RESCHEDULING POLICY',
        content: [
          'The reservation fee is strictly non-refundable.',
          'Requests to reschedule must be submitted at least six (6) months before the original event date and shall be subject to venue availability.',
          'Approved rescheduling requests shall be subject to a PHP 20,000 rescheduling fee.',
          'If the requested new date is unavailable, all payments made shall remain non-refundable.',
          'Cancellation more than 180 days before the event shall result in forfeiture of all payments made.',
          'Cancellation within 180 days but more than 90 days before the event shall require payment of fifty percent (50%) of the Total Contract Price.',
          'Cancellation within ninety (90) days before the event shall require payment of one hundred percent (100%) of the Total Contract Price.',
          'In cases of force majeure, including natural disasters, government restrictions, or similar circumstances beyond the control of both parties, Zion Events Place shall allow one (1) rescheduling without additional charge, subject to venue availability.',
        ],
      },
    ],
  },
  {
    category: 'Event Operations',
    sections: [
      {
        id: 'event-time',
        title: '2) EVENT TIME & CURFEW POLICY',
        content: [
          'Venue access shall be provided according to the package availed:',
          '• Classic Package – Venue access begins at 7:00 AM on the event day.',
          '• Premium Package – Venue access begins at 4:00 PM on the day before the event.',
          '• Ultimate Package – Venue access begins at 4:00 PM on the day before the event.',
          'Strict check-out time for all packages is 10:00 PM on the event day.',
          'Use of the Garden and/or Indoor Hall for the formal event program is limited to five (5) hours unless otherwise agreed in writing.',
          'For events held in the Indoor Hall, air-conditioning operation includes up to forty (40) minutes of pre-cooling immediately prior to the start of the event program. The pre-cooling period shall not be deducted from the five (5)-hour event program allocation.',
          'Overtime use of the venue shall be charged at PHP 4,000 per started hour, subject to venue approval and operational availability.',
        ],
      },
      {
        id: 'weather-transfer',
        title: '3) WEATHER & VENUE TRANSFER POLICY',
        content: [
          'For outdoor events, the Client shall make the final decision to proceed outdoors or transfer to the Indoor Hall no later than two (2) hours before the scheduled ceremony or program start time.',
          'If the Client requests another transfer (Total of 2 Transfers) from the Garden to the Indoor Hall, a Venue Transfer and Reset Fee of PHP 3,000 shall apply to cover manpower and setup adjustments.',
          'Zion Events Place reserves the right to recommend venue transfer in cases where weather conditions may compromise safety, venue operations, equipment protection, or guest comfort.',
        ],
      },
    ],
  },
  {
    category: 'Guest & Seating Management',
    sections: [
      {
        id: 'table-seating',
        title: '4) TABLE ARRANGEMENT & SEATING POLICY',
        content: [
          'Standard guest table arrangement included in the package consists of rectangular guest tables with a recommended seating capacity of ten (10) guests per table.',
          'The standard VIP arrangement consists of two (2) long VIP tables with a combined seating capacity of up to thirty-two (32) guests.',
          'Requests for alternative table layouts, additional VIP seating, full long-table reception setups, custom floor plans, or non-standard seating arrangements may require additional tables, styling materials, manpower, floral arrangements, table settings, and operational adjustments, and shall therefore be subject to additional charges.',
          'Final floor plans and seating arrangements must be approved no later than fourteen (14) days before the event date.',
        ],
      },
      {
        id: 'excess-guest',
        title: '5) GUEST COUNT & EXCESS GUEST POLICY',
        content: [
          'The maximum capacity for Zion Events Place wedding packages is one hundred thirty (130) guests unless otherwise approved in writing.',
          'The Client is responsible for providing an accurate final guest count at least fourteen (14) days before the event date.',
          'Any increase in guest count after the final confirmation shall be subject to availability of food, seating, manpower, venue capacity, and supplier requirements.',
          'Guests in excess of the confirmed contracted guest count shall be charged as follows:',
          '• Classic Package – PHP 1,600 per additional guest',
          '• Premium Package – PHP 2,000 per additional guest',
          '• Ultimate Package – PHP 2,200 per additional guest',
          'The excess guest rate shall cover the corresponding increase in catering requirements and, where applicable, proportional adjustments to included package components such as grazing tables, coffee cart servings, beverages, tables, chairs, table settings, and other guest-dependent services included in the package.',
          'Zion Events Place reserves the right to limit service to the contracted guest count if additional guests exceed venue capacity, available inventory, or operational limitations.',
        ],
      },
      {
        id: 'final-guest-count',
        title: '6) FINAL GUEST COUNT POLICY',
        content: [
          'The Client shall submit and finalize the official guest count no later than fourteen (14) days before the event date.',
          'The final guest count submitted shall be considered the guaranteed guest count for planning, catering, staffing, venue preparation, and supplier coordination purposes.',
          'Any reduction in guest count after the fourteen (14)-day deadline shall not entitle the Client to any refund, credit, deduction, or adjustment in the Total Contract Price.',
          'Requests to increase the guest count after the fourteen (14)-day deadline shall be subject to availability of food, seating, manpower, venue capacity, and supplier requirements, and may incur additional charges.',
          'Zion Events Place reserves the right to decline requests for additional guests if such requests exceed operational capacity or may compromise the quality of service.',
        ],
      },
    ],
  },
  {
    category: 'Styling & Logistics',
    sections: [
      {
        id: 'styling-decor',
        title: '7) STYLING & DECOR POLICY',
        content: [
          'The styling included in the package shall be limited to the design concepts, floral arrangements, color palettes, table setups, and decorative elements offered by Zion Events Place at the time of booking.',
          'The Client acknowledges that Zion Events Place primarily utilizes high-quality artificial (faux) floral arrangements for package inclusions unless otherwise stated.',
          'Requests for fresh flowers, imported flowers, customized styling concepts, specialty materials, non-standard decorative elements, or designs outside the available styling options shall be subject to availability and additional quotation.',
          'All styling upgrades, customizations, and special requests must be approved and confirmed in writing prior to the event date.',
          'Photos, inspiration boards, Pinterest references, and sample images shall be treated as styling inspiration only and shall not constitute an exact replication guarantee unless specifically agreed upon in writing.',
          'Zion Events Place shall make reasonable efforts to achieve the agreed design concept. However, exact replication of inspiration photos, Pinterest images, online references, or third-party works is not guaranteed due to differences in materials, venue conditions, availability, budget, and supplier resources.',
        ],
      },
      {
        id: 'crew-meals',
        title: '8) CREW MEALS POLICY',
        content: [
          'Meals for Zion Events Place personnel assigned during the Wedding Day are included in the package, covering breakfast, lunch, and dinner as applicable to the event schedule.',
          'Meals for outside suppliers, including but not limited to photographers, videographers, hosts, bands, HMUA teams, florists, photo booths, and other third-party suppliers, are not included unless specifically stated in the package.',
          'Clients may request crew meals through Zion Events Place subject to applicable charges and prior arrangement.',
        ],
      },
    ],
  },
];
