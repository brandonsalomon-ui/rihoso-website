// Monthly gathering passes: pay for 2027 monthly gatherings in advance.
// Safe to import in the browser and on the server; the server always recalculates
// the price from these rules before taking payment.

export const GATHERING_PRICE = {
  /** Per gathering for a verified RIHOSO member, in cents. */
  memberCents: 3000,
  /** Per gathering for everyone else, in cents. */
  standardCents: 6000,
} as const;

export type MonthlyGathering = {
  /** Stable key saved with each payment, e.g. "2027-01". */
  slug: string;
  /** e.g. "January 2027" */
  month: string;
  /** Date and venue once known; otherwise "Date and venue to be announced". */
  details: string;
  /** Last day this month can be paid for (YYYY-MM-DD): the gathering date if known, else the month's last day. */
  payBy: string;
};

const TBA = "Date and venue to be announced";

// Fill in `details` (and set `payBy` to the gathering date) as each month is booked.
export const MONTHLY_GATHERINGS: MonthlyGathering[] = [
  { slug: "2027-01", month: "January 2027", details: "Tuesday, January 26 · Rollers, Providence", payBy: "2027-01-26" },
  { slug: "2027-02", month: "February 2027", details: "Tuesday, February 23 · The Capital Grille, Providence", payBy: "2027-02-23" },
  { slug: "2027-03", month: "March 2027", details: TBA, payBy: "2027-03-31" },
  { slug: "2027-04", month: "April 2027", details: TBA, payBy: "2027-04-30" },
  { slug: "2027-05", month: "May 2027", details: TBA, payBy: "2027-05-31" },
  { slug: "2027-06", month: "June 2027", details: TBA, payBy: "2027-06-30" },
  { slug: "2027-07", month: "July 2027", details: TBA, payBy: "2027-07-31" },
  { slug: "2027-08", month: "August 2027", details: TBA, payBy: "2027-08-31" },
  { slug: "2027-09", month: "September 2027", details: TBA, payBy: "2027-09-30" },
  { slug: "2027-10", month: "October 2027", details: TBA, payBy: "2027-10-31" },
  { slug: "2027-11", month: "November 2027", details: TBA, payBy: "2027-11-30" },
  { slug: "2027-12", month: "December 2027", details: TBA, payBy: "2027-12-31" },
];

/** Months that can still be paid for, given today's date in Rhode Island (YYYY-MM-DD). */
export function openGatherings(todayIso: string) {
  return MONTHLY_GATHERINGS.filter((g) => g.payBy >= todayIso);
}

export function gatheringBySlug(slug: string) {
  return MONTHLY_GATHERINGS.find((g) => g.slug === slug);
}

export function gatheringUnitCents(member: boolean) {
  return member ? GATHERING_PRICE.memberCents : GATHERING_PRICE.standardCents;
}
