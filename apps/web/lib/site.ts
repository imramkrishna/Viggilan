/** Shared facts about the product and its owner, used by the footer and legal pages. */
export const SITE = {
  name: "Viggilan",
  url: "https://viggilan.com",
  tagline: "Deployment failure evaluation, grounded in your runbooks.",
  email: "info@viggilan.com",
  owner: {
    name: "Ram Krishna Yadav",
    role: "Founder & developer",
    photo: "/ram-krishna-yadav.jpg",
    website: "https://yadavram.com.np",
    websiteLabel: "yadavram.com.np",
    country: "Nepal",
  },
  year: 2026,
  legalUpdated: "20 December 2026",
} as const;

/** A mailto: link to the contact address, with an optional subject line. */
export function mailtoLink(subject?: string) {
  return subject ? `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}` : `mailto:${SITE.email}`;
}
