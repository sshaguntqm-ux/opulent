import type { NavItem } from "./types";

/** Every entry including children, in display order. */
export function flattenNav(items: NavItem[]): NavItem[] {
  return items.flatMap((i) => [i, ...(i.children ? flattenNav(i.children) : [])]);
}

/**
 * The entry that owns a URL. The backend only sends entries the user may see, so a path that
 * is not found here is, by construction, not allowed (hidden by an Admin, another role's page,
 * or unknown). Matching is exact apart from a trailing slash.
 */
export function findByPath(items: NavItem[], pathname: string): NavItem | undefined {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const all = flattenNav(items);
  return (
    all.find((i) => i.path !== null && i.path === clean) ??
    all.find((i) => i.prefix && i.path !== null && clean.startsWith(`${i.path}/`))
  );
}

export function isGroupActive(item: NavItem, pathname: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return !!item.children?.some((c) => c.path !== null && (c.path === clean || (c.prefix && clean.startsWith(`${c.path}/`))));
}
