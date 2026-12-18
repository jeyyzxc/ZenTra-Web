import type { PolicyCategory } from './policy-types';

export const houseRulesData: readonly PolicyCategory[] = [
  {
    category: 'Venue Care & Restrictions',
    sections: [
      {
        id: 'decoration-restrictions',
        title: '1) DECORATION RESTRICTIONS',
        content: [
          'Nails, screws, drilling, stapling, permanent adhesives, or any installation method that may damage venue property are strictly prohibited unless approved in writing by Zion Events Place.',
        ],
      },
      {
        id: 'cleanliness',
        title: '2) CLEANLINESS & TRASH MANAGEMENT',
        content: [
          'Clients and suppliers are expected to maintain cleanliness throughout the event.',
          'Confetti, glitter, colored powder, smoke powder, and similar materials requiring extraordinary cleaning are prohibited unless approved in writing.',
          'Excessive mess, improper waste disposal, or unusual cleaning requirements may result in additional cleaning charges.',
        ],
      },
      {
        id: 'pre-event-access',
        title: '3) PRE-EVENT ACCESS LIMITATION',
        content: [
          'Access to the venue on the day before the event is intended solely for venue preparation, supplier ingress, room use, styling setup, and other approved event-related activities.',
          'Any activity that may cause excessive noise, disrupt venue operations, consume venue utilities, or require additional manpower may be subject to additional charges and prior approval by Zion Events Place.',
          'Sound checks, band rehearsals, program run-throughs, choir practices, technical rehearsals, or any similar activities conducted prior to the event day are not included in the package unless specifically stated in writing.',
          'Any request to use venue equipment for rehearsals, sound checks, or technical testing before the event date shall be subject to venue approval, staff availability, and corresponding rental or operational fees.',
          'Unauthorized use of venue equipment before the event day is strictly prohibited.',
        ],
      },
    ],
  },
  {
    category: 'Facilities & Spaces',
    sections: [
      {
        id: 'room-use',
        title: '4) ROOM USE & NON-SMOKING RULES',
        content: [
          'Rooms are provided solely for accommodation, preparation, and event-related use.',
          'Towels, personal hygiene items, toiletries, slippers, and similar personal-use items are not provided unless specifically stated in the package.',
          'Cooking, food preparation using portable stoves or appliances, open flames, smoking, and any activity that may pose a fire hazard are strictly prohibited inside the rooms.',
          'Room occupancy must not exceed the maximum capacity designated for each room.',
          'Additional foam mattresses may be rented for PHP 500 per set, inclusive of one (1) pillow and one (1) blanket, subject to availability.',
          'The Client shall be responsible for the conduct of all room occupants and shall be liable for any loss, damage, missing items, excessive cleaning requirements, or violations of venue policies occurring during room use.',
          'Zion Events Place reserves the right to inspect rooms upon check-out and assess corresponding charges for damages, excessive cleaning, or missing items.',
          'Smoking, vaping, use of electronic cigarettes, and any similar smoking devices are strictly prohibited inside all rooms, hallways, comfort rooms, and indoor areas of Zion Events Place.',
          'The Client shall be responsible for all room keys, access cards, access tags, and other room access devices issued by Zion Events Place.',
          'Lost, damaged, unreturned, or misplaced room keys and access devices shall be subject to a replacement charge of PHP 1,000 per item.',
          'The corresponding charge shall be automatically deducted from the Security Damage Deposit.',
        ],
      },
      {
        id: 'swimming-pool',
        title: '5) SWIMMING POOL USE',
        content: [
          'Swimming pool use is permitted only between 7:00 AM and 10:00 PM.',
          'Children must be supervised by a responsible adult at all times.',
          'The venue reserves the right to suspend pool use for safety reasons or policy violations.',
        ],
      },
    ],
  },
  {
    category: 'Guest Conduct & Belongings',
    sections: [
      {
        id: 'client-conduct',
        title: '6) CLIENT & GUEST CONDUCT',
        content: [
          'Zion Events Place reserves the right to terminate this agreement in cases of abusive, threatening, disrespectful, unlawful, or disruptive conduct toward venue staff, suppliers, or guests.',
          'In such cases, Zion may retain reasonable amounts corresponding to services already rendered, administrative costs incurred, and non-recoverable expenses.',
        ],
      },
      {
        id: 'lost-found',
        title: '7) LOST AND FOUND',
        content: [
          'Items left behind after the event shall be kept by Zion Events Place for a maximum period of thirty (30) days.',
          "Unclaimed items beyond this period may be disposed of or donated at the venue's discretion.",
        ],
      },
    ],
  },
];
