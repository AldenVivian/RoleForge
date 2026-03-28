import { SCROLL_CONFIG } from "../shared/constants";

/** Generate a random integer between min and max (inclusive). */
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Wait for a given number of milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ScrollController {
  /** Pause the auto-scroll. */
  pause: () => void;
  /** Resume the auto-scroll. */
  resume: () => void;
  /** Abort the auto-scroll permanently. */
  abort: () => void;
}

export interface ScrollCallbacks {
  /** Called after each scroll step with the current card count in the DOM. */
  onScroll: (cardCount: number) => void;
  /** Called when scroll reaches the end (no new cards). */
  onEnd: () => void;
  /** Called on periodic pause (every N connections). */
  onPause: () => void;
}

/**
 * Auto-scroll the LinkedIn connections page with human-like timing.
 *
 * Returns a controller to pause/resume/abort the scroll.
 * Calls `getCardCount()` after each scroll to detect new cards.
 */
export function startAutoScroll(
  getCardCount: () => number,
  callbacks: ScrollCallbacks
): ScrollController {
  let paused = false;
  let aborted = false;
  let staleScrolls = 0;
  let totalScrolls = 0;

  const controller: ScrollController = {
    pause: () => { paused = true; },
    resume: () => { paused = false; },
    abort: () => { aborted = true; },
  };

  (async () => {
    while (!aborted) {
      // Wait while paused
      while (paused && !aborted) {
        await sleep(200);
      }
      if (aborted) break;

      const prevScrollY = window.scrollY;
      const prevDocHeight = document.documentElement.scrollHeight;
      const prevCount = getCardCount();

      // Scroll down with slight variance
      const distance =
        SCROLL_CONFIG.scrollDistance +
        randInt(-SCROLL_CONFIG.scrollVariance, SCROLL_CONFIG.scrollVariance);

      window.scrollBy({ top: distance, behavior: "smooth" });

      // Wait for smooth scroll to finish + LinkedIn to load new cards
      await sleep(SCROLL_CONFIG.loadWait);

      const newCount = getCardCount();
      const newDocHeight = document.documentElement.scrollHeight;
      const newScrollY = window.scrollY;

      callbacks.onScroll(newCount);

      // Detect "stale" scroll — neither card count nor page height changed
      // and we didn't actually move (hit the bottom)
      const didMove = Math.abs(newScrollY - prevScrollY) > 50;
      const pageGrew = newDocHeight > prevDocHeight;
      const cardsGrew = newCount > prevCount;

      if (cardsGrew || pageGrew) {
        staleScrolls = 0;
      } else if (!didMove) {
        // We're at the absolute bottom and nothing new loaded
        staleScrolls += 2;
      } else {
        staleScrolls++;
      }

      // Check if we've reached the end
      if (staleScrolls >= SCROLL_CONFIG.maxEmptyScrolls) {
        callbacks.onEnd();
        break;
      }

      // Safety cap
      if (newCount >= SCROLL_CONFIG.maxConnections) {
        callbacks.onEnd();
        break;
      }

      totalScrolls++;

      // Periodic pause every N connections (human-like)
      if (
        newCount > 0 &&
        newCount % SCROLL_CONFIG.pauseAfterCount < SCROLL_CONFIG.batchSize
      ) {
        callbacks.onPause();
        await sleep(
          randInt(
            SCROLL_CONFIG.pauseDuration,
            SCROLL_CONFIG.pauseDuration + 1000
          )
        );
      }

      // Random delay between scrolls
      await sleep(
        randInt(SCROLL_CONFIG.scrollDelayMin, SCROLL_CONFIG.scrollDelayMax)
      );
    }
  })();

  return controller;
}
