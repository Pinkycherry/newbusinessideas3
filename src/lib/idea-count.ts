/**
 * Founder's instruction (15 Dec 2026): every site-wide idea total shown on businessidea.io
 * adds this number to the live count, until the founder says otherwise. Use it only for the
 * total shown to visitors; category and topic counts stay as they are. Do not mention it in
 * any copy, and do not use it on the ethicalfounder.in sales page.
 */
export const IDEA_COUNT_OFFSET = 42300;

/** The site-wide idea total as visitors see it. */
export function shownIdeaTotal(liveCount: number): number {
  return liveCount > 0 ? liveCount + IDEA_COUNT_OFFSET : 0;
}
