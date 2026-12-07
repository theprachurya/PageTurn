export const OPENDYSLEXIC_STYLESHEET_HREF = "/fonts/opendyslexic.css";
const OPENDYSLEXIC_LINK_ATTR = "data-pt-opendyslexic";

export function isOpenDyslexicLoaded(targetDocument?: Document): boolean {
  const doc = targetDocument ?? (typeof document !== "undefined" ? document : undefined);
  if (!doc) return false;
  return Boolean(
    doc.querySelector(`link[${OPENDYSLEXIC_LINK_ATTR}="true"]`) ||
      doc.querySelector(`link[rel="stylesheet"][href="${OPENDYSLEXIC_STYLESHEET_HREF}"]`)
  );
}

export function ensureOpenDyslexicLoaded(targetDocument?: Document): HTMLLinkElement | null {
  const doc = targetDocument ?? (typeof document !== "undefined" ? document : undefined);
  if (!doc || !doc.head) return null;

  const existing =
    doc.querySelector<HTMLLinkElement>(`link[${OPENDYSLEXIC_LINK_ATTR}="true"]`) ??
    doc.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href="${OPENDYSLEXIC_STYLESHEET_HREF}"]`);
  if (existing) return existing;

  const link = doc.createElement("link");
  link.rel = "stylesheet";
  link.href = OPENDYSLEXIC_STYLESHEET_HREF;
  link.setAttribute(OPENDYSLEXIC_LINK_ATTR, "true");
  doc.head.appendChild(link);
  return link;
}
