"use client";

import { useEffect, useEffectEvent } from "react";

/** How long to wait for the linked section to appear, then how long it is kept in place while blocks above still load. */
const WAIT_MS = 10_000;
const SETTLE_MS = 2_000;
const CHECK_MS = 100;
/** The first of these from the person ends the holding: from then on the page is theirs to move. */
const USER_INPUT = ["wheel", "touchmove", "pointerdown", "keydown"] as const;

/**
 * Brings the section to the top and keeps it there until the page has settled or the person takes over, then calls
 * `onDone`. Returns the function that lets go early, without `onDone`.
 */
function holdSection(id: string, onDone: () => void): () => void {
  let placed: number | null = null;
  let deadline = Date.now() + WAIT_MS;
  const release = () => {
    window.clearInterval(timer);
    USER_INPUT.forEach((type) => window.removeEventListener(type, finish));
  };
  const finish = () => {
    release();
    onDone();
  };
  const align = () => {
    if (Date.now() > deadline) return finish();
    const section = document.getElementById(id);
    if (!section) return;
    const { top } = section.getBoundingClientRect();
    if (placed !== null && Math.abs(top - placed) <= 1) return;
    if (placed === null) {
      deadline = Date.now() + SETTLE_MS;
      // The browser could not move the reading position itself: the section was not on the page yet.
      if (!section.hasAttribute("tabindex")) section.tabIndex = -1;
      section.focus({ preventScroll: true });
    }
    section.scrollIntoView?.({ block: "start" });
    placed = section.getBoundingClientRect().top;
  };
  const timer = window.setInterval(align, CHECK_MS);
  USER_INPUT.forEach((type) => window.addEventListener(type, finish, { passive: true }));
  return release;
}

/** Takes the hash off the address, unless the person has followed another one meanwhile. */
function dropHash(section: string) {
  const { hash, pathname, search } = window.location;
  if (hash === `#${section}`) window.history.replaceState(null, "", pathname + search);
}

/**
 * Goes to a section of the page being shown, the way a link to it does, but without a new entry in the browser's history:
 * the router reloads the whole page when the person comes back to an entry it did not make itself.
 */
export function openSection(id: string) {
  window.history.replaceState(null, "", `#${id}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** The same for a page without tabs: the section is on the page itself, or comes with its data. */
export function useSectionAnchor(section: string) {
  useSectionLink(new Map([[section, section]]), () => undefined);
}

/**
 * Links that name a section kept inside a tab (`/admin/orders/{id}#contract`): opens the tab the section is in and brings
 * the section to the top. The hash is taken off the address once that is done, so the same link works again after the
 * person has moved to another tab; which tab is open stays in the address as before.
 *
 * @param tabOf the tab each section is in; a hash not listed is left alone
 */
export function useSectionLink<T extends string>(
  tabOf: ReadonlyMap<string, T>,
  openTab: (tab: T) => void,
) {
  const follow = useEffectEvent((): (() => void) | null => {
    const section = window.location.hash.slice(1);
    const tab = tabOf.get(section);
    if (!tab) return null;
    openTab(tab);
    return holdSection(section, () => dropHash(section));
  });
  useEffect(() => {
    let release = follow();
    const onHashChange = () => {
      const next = follow();
      if (!next) return;
      release?.();
      release = next;
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      release?.();
    };
  }, []);
}
