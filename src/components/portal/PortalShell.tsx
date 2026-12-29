"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessMoment } from "@/components/motion/AccessMoment";
import { SmallScene } from "@/components/motion/SiteScene";
import { useGlide } from "@/components/motion/useGlide";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import { ToastProvider } from "@/components/ui/Toast";
import { mentorRoutes, startupRoutes } from "@/lib/portal/routes";
import { usePortalSession } from "@/lib/portal/session-context";
import { LogoutButton } from "./LogoutButton";
import { isNavActive, mentorNav, mentorTabs, mentorTitleFor, startupNav, type NavItem } from "./nav-config";
import { usePageTitle } from "./page-title";
import { NotificationsPanel } from "./NotificationsPanel";
import { PortalUiContext } from "./portal-ui";
import { SupportDialog } from "./SupportDialog";

/**
 * The frame around every logged-in Startup and Mentor page: header, side menu,
 * bell panel, Support pop-up and (Mentor, phones) the footer tabs.
 * (Startup PRD §4.2 and Mentor PRD §4.2.)
 *
 * It reads the signed-in person and their access state from the session
 * (`usePortalSession`), so the same shell serves both portals. Pages render
 * inside <main>.
 *
 * Layers (side menu drawer on phones, bell panel, Support pop-up, avatar menu):
 * only one is open at a time, Esc closes the top one, and focus returns to the
 * button that opened it. The panel and pop-up are native <dialog>s.
 */
export function PortalShell({ children }: { children: ReactNode }) {
  const { session, unreadCount } = usePortalSession();
  const pathname = usePathname();
  const isMentor = session.role === "mentor";

  const [menuOpen, setMenuOpen] = useState(false); // side menu drawer (phones and tablets)
  const [panelOpen, setPanelOpen] = useState(false); // bell panel
  const [supportOpen, setSupportOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false); // Startup avatar drop-down

  const menuButton = useRef<HTMLButtonElement>(null);
  const bellButton = useRef<HTMLButtonElement>(null);
  const avatarButton = useRef<HTMLButtonElement>(null);
  const supportOpener = useRef<HTMLElement | null>(null);
  const sideMenu = useRef<HTMLElement>(null);
  useGlide(sideMenu, "side-menu", pathname); // the marker slides to the page that opened

  // Checking `session.role` narrows the type, so each menu gets the right kind of access state.
  const items: NavItem[] = session.role === "mentor" ? mentorNav(session.access) : startupNav(session.access);
  const tabs: NavItem[] = session.role === "mentor" ? mentorTabs(session.access) : [];

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    menuButton.current?.focus();
  }, []);

  // Moving to another page closes the drawer and the avatar menu.
  useEffect(() => {
    setMenuOpen(false); // eslint-disable-line react-hooks/set-state-in-effect -- reset layers when the address changes
    setAvatarOpen(false);
  }, [pathname]);

  // Esc closes the avatar menu or the drawer (the panel and pop-up are <dialog>s and handle Esc themselves).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (avatarOpen) {
        setAvatarOpen(false);
        avatarButton.current?.focus();
      } else if (menuOpen) {
        closeMenu();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [avatarOpen, menuOpen, closeMenu]);

  // A click anywhere else closes the avatar menu.
  useEffect(() => {
    if (!avatarOpen) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!avatarButton.current?.parentElement?.contains(target)) setAvatarOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [avatarOpen]);

  // Stop the page behind the drawer from scrolling while it is open on a phone.
  useEffect(() => {
    if (!menuOpen) return;
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [menuOpen]);

  /** Opens the Support pop-up (closing the drawer first on phones). */
  function openSupport(opener: HTMLElement | null) {
    supportOpener.current = opener;
    setMenuOpen(false);
    setSupportOpen(true);
  }
  function closeSupport() {
    setSupportOpen(false);
    // The native dialog returns focus itself; this covers the case where the opener was inside the closed drawer.
    (supportOpener.current?.isConnected && supportOpener.current.offsetParent ? supportOpener.current : menuButton.current)?.focus();
  }

  const pageTitle = usePageTitle();
  const homeHref = isMentor ? mentorRoutes.dashboard : startupRoutes.dashboard;
  const profileHref = isMentor ? mentorRoutes.profile : startupRoutes.profile;

  return (
    <ToastProvider variant={isMentor ? "mentor" : "default"}>
      <div data-portal={session.role} className="flex-1 flex flex-col min-w-0">
        {/* Plays when AmpliNxt opened something since the last visit: "You're selected", locks that break open */}
        <AccessMoment email={session.user.email} access={session.access} items={items} startupName={session.user.startupName} />
        {/* Skip link: keyboard users jump past the menu straight to the page. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-[80] focus:top-2 focus:left-2 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-surface-card focus:text-primary-container focus:shadow-lg"
        >
          Skip to content
        </a>

        {/* ---------- Header ---------- */}
        <header
          data-print="hide"
          className="sticky top-0 z-40 bg-surface-card/95 backdrop-blur border-b border-border-subtle"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className={`h-14 ${isMentor ? "px-4" : "px-3"} sm:px-6 flex items-center justify-between gap-3`}>
            <div className={`flex items-center ${isMentor ? "gap-2" : "gap-1.5 sm:gap-2.5"} min-w-0`}>
              <button
                ref={menuButton}
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
                aria-controls="portal-menu"
                aria-expanded={menuOpen}
                className={`lg:hidden w-10 h-10 ${isMentor ? "-ml-2" : ""} rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container-low`}
              >
                <Icon name="menu" size={24} />
              </button>
              <Link href={homeHref} className={`${isMentor ? "hidden md:flex" : "flex"} items-center gap-2.5 min-w-0`}>
                <BrandMark size={32} />
                <span className="min-w-0 leading-tight">
                  <span className="block text-title text-text-heading truncate">AECO Collective</span>
                  {!isMentor && <span className="hidden sm:block text-body-sm text-text-caption truncate">AmpliNxt ConTech Foundry</span>}
                </span>
                {isMentor && (
                  <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">Mentor</span>
                )}
              </Link>
              {/* Mentor on phones: the page title replaces the brand. */}
              {isMentor && <span className="md:hidden text-title text-text-heading truncate">{pageTitle ?? mentorTitleFor(pathname)}</span>}
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                ref={bellButton}
                type="button"
                onClick={() => setPanelOpen(true)}
                aria-haspopup="dialog"
                className="relative w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="notifications" size={isMentor ? 22 : 24} />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-status-error text-white text-[10px] font-bold leading-[18px] text-center"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
                {/* The name screen readers read for the bell, including the unread count. */}
                <span className="sr-only">{unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}</span>
              </button>

              {isMentor ? (
                // Mentor: the avatar opens Profile directly.
                <Link
                  href={profileHref}
                  aria-label={`Profile · ${session.user.fullName}`}
                  className="w-8 h-8 rounded-full bg-primary-container text-on-primary text-label-sm flex items-center justify-center"
                >
                  {session.user.initials}
                </Link>
              ) : (
                // Startup: the avatar opens a small menu (Profile, Log out).
                <div className="relative">
                  <button
                    ref={avatarButton}
                    type="button"
                    onClick={() => setAvatarOpen((open) => !open)}
                    aria-haspopup="menu"
                    aria-expanded={avatarOpen}
                    aria-controls="avatar-menu"
                    className="flex items-center gap-2 h-10 pl-1 pr-1 sm:pr-2 rounded-lg hover:bg-surface-container-low"
                  >
                    <span aria-hidden="true" className="w-8 h-8 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center">
                      {session.user.initials}
                    </span>
                    <span className="hidden sm:flex flex-col items-start leading-tight">
                      <span className="text-label-md text-text-heading">{session.user.fullName}</span>
                      <span className="text-body-sm text-text-caption">{session.user.subtitle}</span>
                    </span>
                    <Icon name="expand_more" size={18} className="hidden sm:inline text-outline" />
                    <span className="sr-only">Account menu</span>
                  </button>
                  {avatarOpen && (
                    <div id="avatar-menu" role="menu" className="absolute right-0 mt-2 w-56 bg-surface-card rounded-xl border border-border-subtle shadow-lg py-1.5 z-50">
                      <div className="px-4 py-2 border-b border-border-subtle mb-1">
                        <p className="text-label-md text-text-heading truncate">{session.user.fullName}</p>
                        <p className="text-body-sm text-text-caption truncate">{session.user.email}</p>
                      </div>
                      <Link role="menuitem" href={profileHref} className="flex items-center gap-2.5 px-4 py-2 text-body-md text-on-surface hover:bg-surface-container-low">
                        <Icon name="account_circle" className="text-outline" />
                        Profile
                      </Link>
                      <LogoutButton role="startup" menuItem className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-body-md text-status-error hover:bg-surface-container-low">
                        <Icon name="logout" />
                        Log out
                      </LogoutButton>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ---------- Side menu + page ---------- */}
        <div className="flex-1 w-full lg:flex">
          {/* Dim layer behind the drawer on phones and tablets */}
          {menuOpen && <div aria-hidden="true" onClick={closeMenu} className="lg:hidden fixed inset-0 z-40 bg-on-surface/40" />}

          <aside
            ref={sideMenu}
            id="portal-menu"
            data-print="hide"
            aria-label="Main navigation"
            className={`${
              isMentor
                ? "fixed inset-y-0 left-0 z-50 w-[85vw] max-w-xs overflow-y-auto bg-surface-card shadow-2xl lg:sticky lg:top-14 lg:z-auto lg:bottom-auto lg:self-start lg:shrink-0 lg:w-64 lg:h-[calc(100vh-3.5rem)] lg:rounded-none lg:shadow-none lg:border-r lg:border-border-subtle"
                : "fixed lg:sticky top-0 lg:top-[57px] left-0 z-50 lg:z-0 h-screen lg:h-[calc(100vh-57px)] w-72 max-w-[85vw] lg:w-64 bg-surface-card border-r border-border-subtle flex flex-col shrink-0"
            } transition-transform duration-200 lg:translate-x-0 lg:visible ${menuOpen ? "translate-x-0" : "-translate-x-full invisible"}`}
            style={isMentor ? { paddingTop: "env(safe-area-inset-top, 0px)" } : undefined}
          >
            {isMentor ? (
              <>
                {/* Mentor card: initials, name, role, a grey badge when the association ended, and the close button on phones. */}
                <div className="p-4 flex items-start justify-between gap-3 border-b border-border-subtle">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-primary-container text-on-primary text-label-md flex items-center justify-center shrink-0">{session.user.initials}</span>
                    <div className="min-w-0">
                      <p className="text-label-md text-text-heading truncate">{session.user.fullName}</p>
                      <p className="text-body-sm text-text-caption truncate">{session.user.subtitle}</p>
                      {session.access === "ended" && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-label-sm bg-surface-container-high text-on-surface-variant">
                          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-on-surface-variant" />
                          <span>Association ended</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <button type="button" onClick={closeMenu} aria-label="Close menu" className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low shrink-0">
                    <Icon name="close" size={22} />
                  </button>
                </div>
                <nav aria-label="Main menu" className="p-2 flex flex-col gap-0.5">
                  {items.map((item) => (
                    <MentorMenuLink key={item.key} item={item} active={isNavActive(item, pathname)} />
                  ))}
                  <hr className="my-2 border-border-subtle" />
                  <button
                    type="button"
                    onClick={(event) => openSupport(event.currentTarget)}
                    aria-haspopup="dialog"
                    className="w-full text-left px-3 py-2.5 text-label-md flex items-center gap-3 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                  >
                    <Icon name="help" />
                    <span>Help &amp; support</span>
                  </button>
                  <LogoutButton role="mentor" className="w-full text-left px-3 py-2.5 text-label-md flex items-center gap-3 rounded-lg text-status-error hover:bg-surface-container-low">
                    <Icon name="logout" />
                    <span>Log out</span>
                  </LogoutButton>
                </nav>
              </>
            ) : (
              <>
            {/* Phones: menu title and close button. Mentor also shows who is signed in. */}
            <div className="lg:hidden h-14 px-4 flex items-center justify-between border-b border-border-subtle" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
              <span className="text-title text-text-heading">Menu</span>
              <button type="button" onClick={closeMenu} aria-label="Close menu" className="w-10 h-10 rounded-lg flex items-center justify-center text-outline hover:bg-surface-container-low">
                <Icon name="close" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3">
              <ul className="flex flex-col gap-1">
                {items.map((item) => (
                  <li key={item.key}>
                    <MenuLink item={item} active={isNavActive(item, pathname)} />
                  </li>
                ))}
              </ul>
            </nav>

            <div className="px-3 pt-3 pb-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={(event) => openSupport(event.currentTarget)}
                aria-haspopup="dialog"
                className="w-full flex items-center gap-3 px-3 h-11 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container-low"
              >
                <Icon name="support_agent" className="text-outline" />
                Support
              </button>
            </div>
              </>
            )}
          </aside>

          <main id="main" className={`flex-1 min-w-0 flex flex-col ${isMentor ? "pb-24 md:pb-12" : ""}`}>
            <PortalUiContext.Provider value={{ openNotifications: () => setPanelOpen(true) }}>{children}</PortalUiContext.Provider>
            {/* Small building-site drawing at the end of every page. The key builds it again on the next page. */}
            <SmallScene key={pathname} place="foot" />
          </main>
        </div>

        {/* ---------- Mentor: footer tabs on phones ---------- */}
        {isMentor && (
          <nav
            aria-label="Main"
            data-print="hide"
            className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-card/95 backdrop-blur border-t border-border-subtle"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            <div className="h-16 flex items-center justify-around">
              {tabs.map((tab) => (
                <TabLink key={tab.key} item={tab} active={isNavActive(tab, pathname)} />
              ))}
            </div>
          </nav>
        )}

        <NotificationsPanel
          open={panelOpen}
          onClose={() => {
            setPanelOpen(false);
            bellButton.current?.focus();
          }}
        />
        <SupportDialog open={supportOpen} onClose={closeSupport} pagePath={pathname} />
      </div>
    </ToastProvider>
  );
}

/** One row of the Mentor menu: a solid blue pill when current, greyed with a lock when not available. */
function MentorMenuLink({ item, active }: { item: NavItem; active: boolean }) {
  if (item.locked) {
    return (
      <span aria-disabled="true" title={item.lockText} className="px-3 py-2.5 text-label-md flex items-center gap-3 rounded-lg text-text-caption opacity-70 cursor-not-allowed">
        <Icon name={item.icon} />
        <span className="flex-1">{item.label}</span>
        <Icon name="lock" size={16} />
        <span className="sr-only">(locked — {item.lockText?.toLowerCase()})</span>
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`px-3 py-2.5 text-label-md flex items-center gap-3 rounded-lg ${active ? "glide-on [--glide-bg:var(--color-primary-container)] text-on-primary" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"}`}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
}

/** One side-menu row: a link, or a greyed row with a lock when it is not open yet. */
function MenuLink({ item, active }: { item: NavItem; active: boolean }) {
  if (item.locked) {
    return (
      <span
        aria-disabled="true"
        title={item.lockText}
        className="flex items-center gap-3 px-3 h-11 rounded-lg text-outline-variant text-label-md cursor-not-allowed"
      >
        <Icon name={item.icon} />
        <span className="flex-1">{item.label}</span>
        <Icon name="lock" size={16} />
        <span className="sr-only">(locked — {item.lockText?.toLowerCase()})</span>
      </span>
    );
  }
  // The current item has a light tint.
  const activeClass = "glide-on [--glide-bg:var(--color-surface-container-low)] text-primary-container";
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 px-3 h-11 rounded-lg text-label-md ${active ? activeClass : "text-on-surface-variant hover:bg-surface-container-low"}`}
    >
      <Icon name={item.icon} filled={active} className={active ? "" : "text-outline"} />
      {item.label}
    </Link>
  );
}

/** One Mentor footer tab (phones). */
function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  if (item.locked) {
    return (
      <span aria-disabled="true" title={item.lockText} className="relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] text-text-caption opacity-60">
        <span className="relative">
          <Icon name={item.icon} size={22} />
          <Icon name="lock" size={12} className="absolute -top-1 -right-2" />
        </span>
        <span className="text-label-sm">{item.label}</span>
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] ${active ? "text-primary-container" : "text-text-caption"}`}
    >
      <Icon name={item.icon} size={22} filled={active} />
      <span className="text-label-sm">{item.label}</span>
    </Link>
  );
}
