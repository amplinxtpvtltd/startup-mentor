"use client";

/**
 * The panel frame around every logged-in page (prototype `portal.js`, Screen 0).
 *
 * Persistent shell (Superadmin PRD §9): this component lives in the panel layout, so
 * the header and sidebar are drawn ONCE; the router swaps only <main>. Changing pages
 * never redraws the menu, and the content fades in (`page-enter`).
 *
 * Layout:
 *  - Header: hamburger (mobile) or back arrow (mobile detail pages), logo, bell, avatar.
 *    No page title in the header (decided 9 Dec 2026): each page shows its title once.
 *  - Website (≥1024 px): permanent left sidebar, 260 px, always visible.
 *  - Mobile / tablet: the hamburger drops the same menu from the top over a dimmed page.
 *  - Mobile footer tabs: Dashboard · Requests · Applications · Users (not on detail pages).
 *  - Bell panel (Screen 29): latest notifications and "Mark all as read".
 *
 * The menu only shows items the role may open (the server already filtered `items`).
 * That is convenience, not security: pages and the database refuse other roles too.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { ToastProvider } from "@/components/ui/Toast";
import { timeAgo } from "@/lib/datetime";
import { adminRoutes } from "@/lib/routes";
import type { AdminNotification, MenuBadges } from "@/lib/shell";
import { FOOTER_SECTIONS, activeItem, backTarget, type NavItem } from "./nav";

export interface ShellUser {
  fullName: string;
  initials: string;
  roleLabel: string;
}

export function AdminShell({
  user,
  items,
  badges,
  notifications,
  now,
  logoutAction,
  markAllReadAction,
  children,
}: {
  user: ShellUser;
  /** Menu items this role may open, in PRD order. */
  items: readonly NavItem[];
  badges: MenuBadges;
  /** null = the list could not be loaded (the bell says so instead of showing nothing). */
  notifications: AdminNotification[] | null;
  /** Server time when the page was rendered, for "5 min ago" (no Date.now() during render). */
  now: number;
  logoutAction: () => Promise<void>;
  markAllReadAction: () => Promise<boolean>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = activeItem(pathname);
  const back = backTarget(pathname);
  const footerItems = FOOTER_SECTIONS.map((s) => items.find((i) => i.section === s)).filter((i): i is NavItem => !!i);

  // Mobile menu open / closed. On the website the sidebar is always visible, so this only matters below 1024 px.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Esc closes the mobile menu and gives focus back to the hamburger.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <ToastProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-surface-card focus:shadow-lg">
        Skip to content
      </a>

      {/* ---------- Header ---------- */}
      <header className="sticky top-0 z-40 bg-surface-card border-b border-border-subtle" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div className="h-14 lg:h-16 px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 min-w-0">
            {back ? (
              // Detail page on mobile: back arrow instead of the hamburger.
              <Link
                href={back.href}
                aria-label={back.label}
                className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container-low"
              >
                <Icon name="arrow_back" size={24} />
              </Link>
            ) : (
              <button
                ref={menuButtonRef}
                type="button"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-controls={menuId}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container-low"
              >
                <Icon name={menuOpen ? "close" : "menu"} size={24} />
              </button>
            )}
            <Link href={adminRoutes.dashboard} className="flex items-center gap-2.5 min-w-0" aria-label="AECO Collective, go to Dashboard">
              <BrandMark />
              <span className="text-title text-primary-container truncate">AECO Collective</span>
            </Link>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Bell notifications={notifications} now={now} markAllReadAction={markAllReadAction} />
            <span role="img" aria-label={user.fullName} className="w-9 h-9 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center">
              {user.initials}
            </span>
          </div>
        </div>
      </header>

      <div className="lg:flex">
        {/* ---------- Menu: mobile drop-down + website sidebar (one <nav>) ---------- */}
        <nav
          id={menuId}
          aria-label="Main menu"
          className={`${menuOpen ? "block animate-down" : "hidden"} lg:block fixed lg:sticky top-14 lg:top-16 inset-x-0 lg:inset-x-auto z-40 lg:z-auto max-h-[calc(100dvh-3.5rem)] lg:max-h-none lg:h-[calc(100dvh-4rem)] overflow-y-auto lg:w-[260px] lg:shrink-0 bg-surface-card border-b lg:border-b-0 lg:border-r border-border-subtle shadow-xl lg:shadow-none py-4`}
        >
          {/* Who is signed in. */}
          <div className="px-5 pb-4 mb-2 border-b border-border-subtle flex items-center gap-3">
            <span aria-hidden="true" className="w-9 h-9 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0">
              {user.initials}
            </span>
            <div className="min-w-0">
              <p className="text-label-md text-text-heading truncate">{user.fullName}</p>
              <p className="text-body-sm text-text-caption">{user.roleLabel}</p>
            </div>
          </div>

          <ul className="flex flex-col gap-0.5 px-3">
            {items.map((item) => {
              const isActive = item.section === active?.section;
              const count = item.badge ? badges[item.badge] : undefined;
              return (
                <li key={item.section}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`relative flex items-center gap-3 px-3 h-11 rounded-lg text-label-md ${
                      isActive ? "bg-primary-soft text-primary-container" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                    }`}
                  >
                    {isActive && <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-primary-container" />}
                    <Icon name={item.icon} size={20} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {!!count && (
                      <span aria-label={`${count} pending`} className="min-w-5 h-5 px-1.5 rounded-full bg-status-error text-white text-[11px] font-bold flex items-center justify-center">
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Log out: a form posting to the server action, so the server session really ends. */}
          <div className="mt-3 pt-3 mx-3 border-t border-border-subtle">
            <form action={logoutAction}>
              <button
                type="submit"
                className="w-full flex items-center gap-3 px-3 h-11 rounded-lg text-label-md text-on-surface-variant hover:bg-error-container hover:text-status-error"
              >
                <Icon name="logout" size={20} />
                <span>Log out</span>
              </button>
            </form>
          </div>
        </nav>

        {/* Dimmed page behind the mobile menu; a click closes the menu. */}
        {menuOpen && <div aria-hidden="true" onClick={() => setMenuOpen(false)} className="lg:hidden fixed inset-0 top-14 z-30 bg-on-surface/45 animate-fade" />}

        {/* ---------- Page content (the only part the router swaps) ---------- */}
        <main id="main" key={pathname} className={`page-enter flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-5 lg:pt-8 ${back ? "pb-10" : "pb-24"} lg:pb-10`}>
          {children}
        </main>
      </div>

      {/* ---------- Mobile footer tabs (not on detail pages) ---------- */}
      {!back && footerItems.length > 0 && (
        <nav
          aria-label="Quick links"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-surface-card border-t border-border-subtle grid"
          style={{ gridTemplateColumns: `repeat(${footerItems.length}, minmax(0, 1fr))`, paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          {footerItems.map((item) => {
            const isActive = item.section === active?.section;
            return (
              <Link
                key={item.section}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-label-sm ${isActive ? "text-primary-container" : "text-text-caption hover:text-primary-container"}`}
              >
                {isActive && <span aria-hidden="true" className="absolute top-0 left-4 right-4 h-0.5 rounded-b bg-primary-container" />}
                <Icon name={item.icon} size={22} filled={isActive} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </ToastProvider>
  );
}

/** Brand mark: the same building icon as the Startup and Mentor portals (static SVG). */
function BrandMark() {
  return (
    <span className="w-8 h-8 rounded-lg bg-linear-to-br from-gradient-start to-gradient-end flex items-center justify-center shrink-0">
      <svg className="w-4 h-4 text-on-primary" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 21h18" />
        <path d="M5 21V7l8-4v18" />
        <path d="M19 21V11l-6-4" />
        <path d="M9 9v.01" />
        <path d="M9 13v.01" />
        <path d="M9 17v.01" />
      </svg>
    </span>
  );
}

/**
 * Bell button + notifications panel (Screen 29).
 * Unread items show a navy dot; the red count hides when nothing is unread.
 * "Mark all as read" updates the screen at once, then asks the server; if the server
 * fails, the dots come back so the screen never lies about what was saved.
 */
function Bell({
  notifications,
  now,
  markAllReadAction,
}: {
  notifications: AdminNotification[] | null;
  now: number;
  markAllReadAction: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [allRead, setAllRead] = useState(false);
  const [pending, startTransition] = useTransition();
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const list = notifications ?? [];
  const isRead = (n: AdminNotification) => allRead || n.read;
  const unread = list.filter((n) => !isRead(n)).length;

  // Close on a click outside the bell area or on Esc.
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function markAll() {
    setAllRead(true);
    startTransition(async () => {
      const ok = await markAllReadAction();
      if (!ok) setAllRead(false);
    });
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-controls={panelId}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => setOpen((v) => !v)}
        className="relative w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
      >
        <Icon name="notifications" size={22} />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-status-error text-white text-[10px] font-bold flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div id={panelId} className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-16 sm:top-12 sm:w-96 z-50 bg-surface-card rounded-xl border border-border-subtle shadow-xl animate-down">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle">
            <h2 className="text-title text-text-heading">Notifications</h2>
            {unread > 0 && (
              <button type="button" onClick={markAll} disabled={pending} className="text-label-md text-link hover:underline disabled:opacity-60">
                Mark all as read
              </button>
            )}
          </div>
          {notifications === null ? (
            <p className="px-4 py-6 text-body-md text-text-caption text-center">Notifications could not be loaded. Refresh the page to try again.</p>
          ) : list.length === 0 ? (
            <p className="px-4 py-6 text-body-md text-text-caption text-center">You have no notifications.</p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto divide-y divide-border-subtle">
              {list.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-surface-container-low">
                    <span aria-hidden="true" className={`mt-2 w-2 h-2 rounded-full shrink-0 ${isRead(n) ? "bg-transparent" : "bg-primary-container"}`} />
                    <span className="min-w-0">
                      <span className="block text-label-md text-text-heading">
                        {n.title}
                        {!isRead(n) && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="block text-body-sm text-on-surface-variant">{n.detail}</span>
                      <span className="block text-body-sm text-text-caption mt-0.5">{timeAgo(n.at, now)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
