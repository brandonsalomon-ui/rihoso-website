import { PHOTOS, type Photo } from "@/lib/photos";

export type SocietyEvent = {
  title: string;
  shortTitle?: string;
  /** Label shown on the site, e.g. "April 12, 2026" or "June 2026". */
  date: string;
  /** Last day the event should be listed (YYYY-MM-DD). Omit for recurring events. */
  endsOn?: string;
  time: string;
  location: string;
  /** Admission shown with the event details, e.g. "$30 members · $60 nonmembers". */
  price?: string;
  description: string;
  shortDescription?: string;
  recurring?: boolean;
  /** Small tag next to the date, e.g. "Members". */
  badge?: string;
  /** Photos shown with the event; the first one also leads the home-page card. */
  photos?: Photo[];
  /** Optional call to action shown under the details. */
  link?: { href: string; label: string };
  /** Venue hosting the event, shown under the photos with its links. */
  host?: { name: string; links: { href: string; label: string }[] };
  /** Guest speaker panel shown under the description. */
  speaker?: {
    name: string;
    title: string;
    photo: string;
    heading: string;
    text: string;
    closing?: string;
    links: { href: string; label: string }[];
    photoCredit?: string;
  };
  /** Turns on the RSVP form. `slug` keys the saved RSVPs; `closesOn` is the last day to RSVP (YYYY-MM-DD). */
  rsvp?: { slug: string; closesOn: string };
};

// Add new events here. Each dated event disappears from the site automatically
// the day after its `endsOn` date. While this list is empty, the Events page and
// the home page show a "no gatherings scheduled" message instead.
//
// Example:
//   {
//     title: "Spring Gathering",
//     date: "April 16, 2027",
//     endsOn: "2027-04-16",
//     time: "6:00 PM",
//     location: "University Club, Providence",
//     description: "An evening of watches, conversation, and a watchmaking demonstration.",
//   },
//
// For a monthly meeting, set `recurring: true` (and leave out `endsOn`); the site
// then also shows the next first-Thursday date.
export const EVENTS: SocietyEvent[] = [
  {
    title: "Late Fall Members' Meet-Up at Capriccio",
    shortTitle: "Late Fall Meet-Up at Capriccio",
    date: "Tuesday, November 24, 2026",
    endsOn: "2026-11-24",
    time: "7:00 – 9:00 PM",
    location: "Capriccio (bar area), 2 Pine Street, Providence",
    badge: "Members",
    description:
      "Close out the season with friends and fine watches in the candlelit bar at Capriccio, the downtown Providence landmark on the Riverwalk. Wear something from your collection, talk shop with working watchmakers, and get a first look at the new RIHOSO Watch Exchange, the Society's marketplace for buying and selling fine watches.",
    shortDescription:
      "Friends, fine watches, and watchmakers in the bar at Capriccio, plus a first look at our new Watch Exchange.",
    photos: [PHOTOS.capriccioBar, PHOTOS.capriccioAwning, PHOTOS.membersWatches, PHOTOS.demoConversation, PHOTOS.membersMingle],
    link: { href: "/marketplace", label: "Preview the Watch Exchange" },
    rsvp: { slug: "capriccio-2026-11-24", closesOn: "2026-11-20" },
  },
  {
    title: "An Evening with Mitchel Thompson of ONVA Watches",
    shortTitle: "An Evening with Mitchel Thompson of ONVA Watches",
    date: "Tuesday, January 26, 2027",
    endsOn: "2027-01-26",
    time: "7:00 PM",
    location: "Rollers Sports Bar & Grill, 33 Aborn Street, Providence",
    price: "$30 members · $60 nonmembers",
    badge: "Guest Speaker",
    description:
      "RIHOSO opens 2027 with one of our own. Master Watchmaker Mitchel Thompson will take us through how he became a watchmaker: his schooling, his career at the bench, and the exciting new chapter he's writing now with his own watch brand, ONVA. The evening also features a wine and beer tasting with light snacks from Rollers, included with admission.",
    shortDescription:
      "Master Watchmaker Mitchel Thompson on how he became a watchmaker, his schooling and career, and his own new watch brand, ONVA. Plus a wine and beer tasting with light snacks from Rollers, included with admission.",
    host: {
      name: "Rollers Sports Bar & Grill",
      links: [
        { href: "https://www.rollerspvd.com/", label: "Visit Rollers" },
        { href: "https://www.instagram.com/rollers_pvd/", label: "Follow @rollers_pvd" },
      ],
    },
    speaker: {
      name: "Mitchel Thompson",
      title: "Master Watchmaker · Owner of ONVA Watches",
      photo: "/people/mitchel-thompson.webp",
      heading: "Meet the ONVA Day Diver",
      text:
        "Designed in Rhode Island, the Day Diver is a 39mm automatic dive watch with a ceramic bezel, domed sapphire crystal and 200 meters of water resistance. The ONVA name comes from the French \"on y va,\" or \"let's go.\" Pre-orders are open, with delivery expected in March 2027.",
      closing: "Wear something from your collection, bring a friend who loves watches, and come with questions.",
      links: [
        { href: "https://www.onvawatches.com/", label: "Visit ONVA Watches" },
        { href: "https://www.instagram.com/onvawatches/", label: "Follow @onvawatches" },
        { href: "https://www.instagram.com/watchcritic/", label: "Follow @watchcritic" },
      ],
      photoCredit: "Watch images courtesy of ONVA Watches",
    },
    photos: [PHOTOS.onvaWrist, PHOTOS.onvaWater, PHOTOS.onvaLume, PHOTOS.onvaFront, PHOTOS.onvaCaseback, PHOTOS.rollersExterior],
    link: { href: "/events#prepay", label: "Pay in advance" },
  },
  {
    title: "Save the Date: February Gathering at The Capital Grille",
    shortTitle: "February Gathering at The Capital Grille",
    date: "Tuesday, February 23, 2027",
    endsOn: "2027-02-23",
    time: "7:00 – 9:00 PM",
    location: "The Capital Grille, 10 Memorial Boulevard, Providence",
    price: "$30 members · $60 nonmembers",
    badge: "Save the Date",
    description:
      "Our February meeting moves to The Capital Grille in downtown Providence for an evening of fine watches and good company. Wear something from your collection, catch up with fellow collectors and watchmakers, and bring a friend who loves watches. More details on the evening will be announced here soon, and members will hear first.",
    shortDescription:
      "February's monthly meeting at The Capital Grille in downtown Providence. More details coming soon.",
    photos: [
      PHOTOS.capitalGrilleReception,
      PHOTOS.capitalGrilleDiningRoom,
      PHOTOS.capitalGrilleFriends,
      PHOTOS.capitalGrilleWristCheck,
      PHOTOS.capitalGrilleLapelPin,
    ],
    link: { href: "/events#prepay", label: "Pay in advance" },
  },
];

/** Today's date in Rhode Island as YYYY-MM-DD. */
export function todayInRI(now = new Date()) {
  return now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

export function upcomingEvents(now = new Date()) {
  const today = todayInRI(now);
  return EVENTS.filter((e) => e.recurring || !e.endsOn || e.endsOn >= today);
}

/** Next first-Thursday-of-the-month meeting date, e.g. "Thursday, November 5". */
export function nextMonthlyMeeting(now = new Date()) {
  const today = todayInRI(now);
  let [y, m] = today.split("-").map(Number);
  for (let i = 0; i < 3; i++) {
    const first = new Date(Date.UTC(y, m - 1, 1));
    const offset = (4 - first.getUTCDay() + 7) % 7; // 4 = Thursday
    const d = new Date(Date.UTC(y, m - 1, 1 + offset));
    const iso = d.toISOString().slice(0, 10);
    if (iso >= today) {
      return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
    }
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return null;
}

/** The dated event happening today in Rhode Island, if any (for "Sponsor Tonight's Event"). */
export function tonightsEvent(now = new Date()) {
  const today = todayInRI(now);
  return EVENTS.find((e) => !e.recurring && e.endsOn === today) ?? null;
}

export function tonightsEventTitle(now = new Date()) {
  const e = tonightsEvent(now);
  return e ? e.shortTitle ?? e.title : null;
}
