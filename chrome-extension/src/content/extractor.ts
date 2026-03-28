import type { ExtractedConnection } from "../shared/types";

/**
 * LinkedIn connections page DOM extractor.
 *
 * LinkedIn uses fully obfuscated class names that change frequently.
 * Instead of relying on class names, we use structural patterns:
 *
 * Connection card structure (as of March 2026):
 *   div[componentkey]                    ← card root
 *     a[href*="/in/"]                    ← avatar link (contains <figure>)
 *     div
 *       div
 *         a[href*="/in/"]               ← name link (contains <p> with name)
 *           div
 *             p                          ← full name
 *             div > p                    ← headline
 *         p "Connected on ..."           ← connection date
 *     div                                ← action buttons (message, more)
 */

/** Parse a full name string into first and last name. */
function parseName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

/** Normalize a LinkedIn profile URL (strip query params, trailing slashes). */
function normalizeProfileUrl(href: string): string {
  try {
    const url = new URL(href, "https://www.linkedin.com");
    const path = url.pathname.replace(/\/+$/, "");
    return `https://www.linkedin.com${path}`;
  } catch {
    return href;
  }
}

/**
 * Find connection card elements on the page.
 *
 * Strategy 1 (primary): Find "Connected on" text → walk up to div[componentkey].
 * Strategy 2 (fallback): Find div[componentkey] elements that contain a[href*="/in/"].
 * Strategy 3 (fallback): Find any container div with a[href*="/in/"] + "Connected on".
 *
 * Multiple strategies because LinkedIn's DOM varies and we need resilience.
 */
function findCardElements(): HTMLElement[] {
  // Strategy 1: "Connected on" text → walk up to div[componentkey]
  let cards = findCardsViaConnectedOnText();
  if (cards.length > 0) return cards;

  // Strategy 2: div[componentkey] that has profile links
  cards = findCardsViaComponentKey();
  if (cards.length > 0) return cards;

  // Strategy 3: Any container with profile links and "Connected on" nearby
  cards = findCardsViaProfileLinks();
  return cards;
}

/** Strategy 1: Anchor on "Connected on" text, walk up to componentkey container. */
function findCardsViaConnectedOnText(): HTMLElement[] {
  const cards: HTMLElement[] = [];

  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT,
    {
      acceptNode(node) {
        const el = node as HTMLElement;
        if (
          el.tagName === "P" &&
          el.textContent?.trim().startsWith("Connected on")
        ) {
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_SKIP;
      },
    }
  );

  while (walker.nextNode()) {
    const connectedOnP = walker.currentNode as HTMLElement;

    // Walk up to find the card root — ancestor div[componentkey] with a profile link
    let card: HTMLElement | null = connectedOnP.parentElement;
    while (card) {
      if (
        card.tagName === "DIV" &&
        card.hasAttribute("componentkey") &&
        card.querySelector('a[href*="/in/"]')
      ) {
        break;
      }
      card = card.parentElement;
    }

    if (card && !cards.includes(card)) {
      cards.push(card);
    }
  }

  return cards;
}

/** Strategy 2: Find div[componentkey] elements that contain profile links. */
function findCardsViaComponentKey(): HTMLElement[] {
  const cards: HTMLElement[] = [];
  const candidates = document.querySelectorAll<HTMLElement>("div[componentkey]");

  for (const el of candidates) {
    if (
      el.querySelector('a[href*="/in/"]') &&
      // Must look like a person card — has a name-like <p> element
      el.querySelector("p")
    ) {
      cards.push(el);
    }
  }

  return cards;
}

/** Strategy 3: Find profile link anchors and walk up to a reasonable container. */
function findCardsViaProfileLinks(): HTMLElement[] {
  const cards: HTMLElement[] = [];
  const links = document.querySelectorAll<HTMLAnchorElement>('a[href*="/in/"]');

  for (const link of links) {
    // Walk up a few levels to find a container that looks like a card
    // (has siblings or children that indicate a card structure)
    let candidate: HTMLElement | null = link.parentElement;
    let depth = 0;
    while (candidate && depth < 8) {
      // A card container is typically a div that has both a profile link
      // and some text content (name, headline, or connection date)
      if (
        candidate.tagName === "DIV" &&
        candidate.querySelectorAll('a[href*="/in/"]').length >= 1 &&
        candidate.querySelectorAll("p").length >= 1 &&
        // Don't grab the whole page — card should be reasonably sized
        candidate.children.length >= 2 &&
        candidate.children.length <= 20
      ) {
        // Check if this looks like a repeating card (has siblings of similar structure)
        const parent = candidate.parentElement;
        if (parent) {
          const siblings = parent.children;
          let similarCount = 0;
          for (const sib of siblings) {
            if (sib.querySelector?.('a[href*="/in/"]')) similarCount++;
          }
          if (similarCount >= 2) {
            if (!cards.includes(candidate)) cards.push(candidate);
            break;
          }
        }
      }
      candidate = candidate.parentElement;
      depth++;
    }
  }

  return cards;
}

/**
 * Extract connection data from a single card element.
 */
function extractFromCard(card: HTMLElement): ExtractedConnection | null {
  // Find all profile links in this card
  const profileLinks = card.querySelectorAll<HTMLAnchorElement>(
    'a[href*="/in/"]'
  );
  if (profileLinks.length === 0) return null;

  // The name link is the one that contains a <p> with the person's name
  // (as opposed to the avatar link which contains a <figure>)
  let nameLink: HTMLAnchorElement | null = null;
  for (const link of profileLinks) {
    if (link.querySelector("p") && !link.querySelector("figure")) {
      nameLink = link;
      break;
    }
  }

  // Fallback: if all links have <figure>, use the last one
  if (!nameLink) nameLink = profileLinks[profileLinks.length - 1];
  if (!nameLink?.href) return null;

  const profileUrl = normalizeProfileUrl(nameLink.href);
  if (!profileUrl.includes("/in/")) return null;

  // Extract name — the first <p> inside the name link
  const paragraphs = nameLink.querySelectorAll("p");
  const nameText = paragraphs[0]?.textContent?.trim() || "";
  if (!nameText) return null;

  const { firstName, lastName } = parseName(nameText);
  if (!firstName) return null;

  // Extract headline — the second <p> inside the name link's container,
  // or a <p> nested deeper in a child div
  let headline: string | null = null;
  if (paragraphs.length >= 2) {
    headline = paragraphs[1]?.textContent?.trim() || null;
  } else {
    // Look for headline in a sibling div's <p>
    const nameContainer = nameLink.querySelector("div");
    if (nameContainer) {
      const nestedPs = nameContainer.querySelectorAll("p");
      for (const p of nestedPs) {
        const text = p.textContent?.trim() || "";
        if (text && text !== nameText && !text.startsWith("Connected on")) {
          headline = text;
          break;
        }
      }
    }
  }

  // Extract connection date — look for "Connected on" paragraph in the card
  let connectedOn: string | null = null;
  const allPs = card.querySelectorAll("p");
  for (const p of allPs) {
    const text = p.textContent?.trim() || "";
    if (text.startsWith("Connected on")) {
      // "Connected on March 26, 2026" → extract date part
      connectedOn = text.replace("Connected on ", "").trim();
      break;
    }
  }

  return {
    firstName,
    lastName,
    headline,
    linkedinProfileUrl: profileUrl,
    connectedOn,
  };
}

/**
 * Detect whether the current page has connection cards we can extract.
 * Returns true if at least one card is found.
 */
export function detectStrategy(): { type: "componentkey" } | null {
  const cards = findCardElements();
  return cards.length > 0 ? { type: "componentkey" } : null;
}

/**
 * Extract all visible connections not already in the `seen` set.
 */
export function extractConnections(
  _strategy: ReturnType<typeof detectStrategy>,
  seen: Set<string>
): ExtractedConnection[] {
  const cards = findCardElements();
  const results: ExtractedConnection[] = [];

  for (const card of cards) {
    const conn = extractFromCard(card);
    if (!conn) continue;
    if (seen.has(conn.linkedinProfileUrl)) continue;

    seen.add(conn.linkedinProfileUrl);
    results.push(conn);
  }

  return results;
}

/**
 * Count how many connection cards are currently in the DOM.
 */
export function countCards(
  _strategy: ReturnType<typeof detectStrategy>
): number {
  return findCardElements().length;
}
