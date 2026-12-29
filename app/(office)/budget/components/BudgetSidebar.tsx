
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  LayoutDashboard,
  Landmark,
  Wallet,
  FileText,
  Receipt,
  ChartNoAxesCombined,
  Settings,
  Menu,
  X,
  Building2,
  ClipboardList,
  FileBarChart,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Send,
  Network,
  GitBranch,
  ListTree,
  ArrowLeftRight,
  History,
  BookOpen,
  type LucideIcon,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

interface MenuItem {
  label: string;
  href: string;
  icon: LucideIcon;
  children?: MenuItem[];
}

interface MenuGroup {
  title: string;
  shortLabel: string;
  icon: LucideIcon;
  items: MenuItem[];
}

interface BudgetSidebarProps {
  children: React.ReactNode;
}

// ==========================================
// MENU CONFIGURATION
// ==========================================

const menuGroups: MenuGroup[] = [
  {
    title: "MAIN",
    shortLabel: "Main",
    icon: LayoutDashboard,
    items: [
      {
        label: "Dashboard",
        href: "/budget",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "BUDGET PREPARATION",
    shortLabel: "Preparation",
    icon: Landmark,
    items: [
      {
        label: "Appropriations",
        href: "/budget/appropriations",
        icon: Landmark,
      },
    ],
  },
  {
    title: "BUDGET EXECUTION",
    shortLabel: "Execution",
    icon: Wallet,
    items: [
      {
        label: "Allotments",
        href: "/budget/allotments",
        icon: Wallet,
      },
      {
        label: "Obligation Requests (OBR)",
        href: "/budget/obrs",
        icon: FileText,
      },
      {
        label: "Purchase Request (PR)",
        href: "/budget/purchase_requests",
        icon: FileText,
      },
    ],
  },
  {
    title: "DISBURSEMENT",
    shortLabel: "Vouchers",
    icon: Receipt,
    items: [
      {
        label: "Disbursement Vouchers",
        href: "/budget/disbursement-vouchers",
        icon: Receipt,
      },
    ],
  },
  {
    title: "CHECK ISSUANCE",
    shortLabel: "Check",
    icon: ClipboardList,
    items: [
      {
        label: "Check Issuance",
        href: "/budget/check-issuance",
        icon: ClipboardList,
        children: [
          {
            label: "Check Assign",
            href: "/budget/check-issuance/check-assign",
            icon: ClipboardCheck,
          },
          {
            label: "Check Advicing",
            href: "/budget/check-issuance/check-advice",
            icon: FileText,
          },
          {
            label: "Check Posting",
            href: "/budget/check-issuance/check-posting",
            icon: FileText,
          },
          {
            label: "Check Releasing",
            href: "/budget/check-issuance/check-releasing",
            icon: Send,
          },
        ],
      },
    ],
  },
  {
    title: "REPORTS",
    shortLabel: "Reports",
    icon: ChartNoAxesCombined,
    items: [
      {
        label: "Budget Utilization",
        href: "/budget/reports/utilization",
        icon: ChartNoAxesCombined,
      },
      {
        label: "Appropriations Summary",
        href: "/budget/reports/appropriations",
        icon: FileBarChart,
      },
      {
        label: "Disbursement Summary",
        href: "/budget/reports/disbursements",
        icon: FileText,
      },
    ],
  },
  {
    title: "SOE MANAGEMENT",
    shortLabel: "SOE",
    icon: Network,
    items: [
      {
        label: "SOE Management",
        href: "/budget/soe/management",
        icon: FileBarChart,
        children: [
          {
            label: "Sectors",
            href: "/budget/soe/management/sectors",
            icon: Network,
          },
          {
            label: "Functions",
            href: "/budget/soe/management/functions",
            icon: GitBranch,
          },
          {
            label: "Reporting Lines",
            href: "/budget/soe/management/reporting-lines",
            icon: ListTree,
          },
          {
            label: "Deduction Mappings",
            href: "/budget/soe/management/deduction-mappings",
            icon: ArrowLeftRight,
          },
          {
            label: "Account Mappings",
            href: "/budget/soe/management/account-mappings",
            icon: BookOpen,
          },
          {
            label: "SOE Ledger",
            href: "/budget/soe/management/ledger",
            icon: FileBarChart,
          },
          {
            label: "Audit History",
            href: "/budget/soe/management/audit-history",
            icon: History,
          },
        ],
      },
    ],
  },
];

const settingsItems: MenuItem[] = [
  {
    label: "Offices",
    href: "/budget/offices",
    icon: Building2,
  },
  {
    label: "Categories and Expense Accounts",
    href: "/budget/accounts",
    icon: FolderOpen,
  },
];

// ==========================================
// COMPONENT
// ==========================================

export default function BudgetSidebar({
  children,
}: BudgetSidebarProps) {
  const pathname = usePathname();

  // Second panel
  const [activeGroup, setActiveGroup] = useState<string | null>(
    null
  );

  // Mobile sidebar
  const [mobileOpen, setMobileOpen] = useState(false);

  // Nested menu states
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  // ==========================================
  // ACTIVE ROUTE
  // ==========================================

  const isActive = (href: string) => {
    if (href === "/budget") {
      return pathname === href;
    }

    return (
      pathname === href ||
      pathname.startsWith(href + "/")
    );
  };

  const currentGroup = menuGroups.find((group) =>
    group.items.some(
      (item) =>
        isActive(item.href) ||
        item.children?.some((child) => isActive(child.href))
    )
  );

  const isSettingsActive = settingsItems.some((item) =>
    isActive(item.href)
  );

  const activeRail = isSettingsActive
    ? "SETTINGS"
    : currentGroup?.title ?? null;

  // ==========================================
  // PANEL CONTROLS
  // ==========================================

  // Clicking an icon opens or switches the panel.
  // Clicking the same icon again does NOT close it.
  const togglePanel = (groupTitle: string) => {
    setActiveGroup(groupTitle);
  };

  // Explicit collapse control
  const collapsePanel = () => {
    setActiveGroup(null);
  };

  const toggleSubmenu = (href: string) => {
    setExpandedMenus((current) =>
      current.includes(href)
        ? current.filter((item) => item !== href)
        : [...current, href]
    );
  };

  // Navigation must NOT close the desktop second panel.
  // On mobile, only hide the mobile sidebar.
  const closeMobileSidebar = () => {
    setMobileOpen(false);
  };

  // ==========================================
  // AUTOMATICALLY EXPAND ACTIVE NESTED MENUS
  // ==========================================

  useEffect(() => {
    const activeParents = menuGroups.flatMap((group) =>
      group.items
        .filter((item) =>
          item.children?.some((child) => isActive(child.href))
        )
        .map((item) => item.href)
    );

    setExpandedMenus((current) =>
      Array.from(new Set([...current, ...activeParents]))
    );
  }, [pathname]);

  // ==========================================
  // MENU ITEM RENDERER
  // ==========================================

  const renderMenuItems = (items: MenuItem[]) => {
    return (
      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;

          const hasChildren = Boolean(
            item.children?.length
          );

          const open = expandedMenus.includes(item.href);

          const active =
            isActive(item.href) ||
            Boolean(
              item.children?.some((child) =>
                isActive(child.href)
              )
            );

          return (
            <div key={item.href}>
              {hasChildren ? (
                <>
                  <button
                    type="button"
                    onClick={() => toggleSubmenu(item.href)}
                    className={`
                      flex min-h-[42px] w-full items-center gap-3
                      rounded-lg px-3 py-2 text-left text-[13px]
                      transition-colors
                      ${
                        active
                          ? "bg-[#E3EDF4] font-semibold text-[#476C89]"
                          : "text-slate-600 hover:bg-[#EDF2F6]"
                      }
                    `}
                  >
                    <Icon
                      size={17}
                      className="shrink-0"
                    />

                    <span className="min-w-0 flex-1">
                      {item.label}
                    </span>

                    {open ? (
                      <ChevronDown size={15} />
                    ) : (
                      <ChevronRight size={15} />
                    )}
                  </button>

                  {open && (
                    <div className="ml-5 mt-1 space-y-1 border-l border-[#DCE3E9] pl-3">
                      {item.children?.map((child) => {
                        const ChildIcon = child.icon;
                        const childActive = isActive(child.href);

                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={closeMobileSidebar}
                            className={`
                              flex min-h-[37px] items-center gap-2
                              rounded-lg px-3 py-2 text-[12px]
                              transition-colors
                              ${
                                childActive
                                  ? "bg-[#E3EDF4] font-semibold text-[#476C89]"
                                  : "text-slate-500 hover:bg-[#EDF2F6] hover:text-slate-800"
                              }
                            `}
                          >
                            <ChildIcon
                              size={15}
                              className="shrink-0"
                            />

                            <span>{child.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  href={item.href}
                  onClick={closeMobileSidebar}
                  className={`
                    flex min-h-[42px] items-center gap-3
                    rounded-lg px-3 py-2 text-[13px]
                    transition-colors
                    ${
                      active
                        ? "bg-[#E3EDF4] font-semibold text-[#476C89]"
                        : "text-slate-600 hover:bg-[#EDF2F6] hover:text-slate-800"
                    }
                  `}
                >
                  <Icon
                    size={17}
                    className="shrink-0"
                  />

                  <span>{item.label}</span>
                </Link>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // ==========================================
  // SECOND PANEL DATA
  // ==========================================

  const selectedGroup = menuGroups.find(
    (group) => group.title === activeGroup
  );

  const showSettings = activeGroup === "SETTINGS";

  // ==========================================
  // MAIN LAYOUT
  // ==========================================

  return (
    <div className="flex min-h-screen bg-[#F5F7F9]">

      {/* MOBILE OVERLAY */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ======================================
          SIDEBAR
      ====================================== */}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex
          border-r border-[#DCE3E9] bg-[#F8FAFC]
          transition-transform duration-200
          lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }
        `}
      >

        {/* ==================================
            FIRST PANEL: NAVIGATION RAIL
        ================================== */}

        <div className="flex w-[72px] shrink-0 flex-col items-center border-r border-[#DCE3E9] bg-[#F1F4F7]">

          {/* MENU BUTTON */}
          <div className="flex h-[68px] w-full items-center justify-center border-b border-[#DCE3E9]">
            <button
              type="button"
              onClick={() => {
                if (mobileOpen) {
                  setMobileOpen(false);
                  collapsePanel();
                } else {
                  // Explicitly collapse if open.
                  // Otherwise open the active route's group.
                  setActiveGroup((current) =>
                    current ? null : activeRail
                  );
                }
              }}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900"
              title="Toggle navigation"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? (
                <X size={21} />
              ) : (
                <Menu size={21} />
              )}
            </button>
          </div>

          {/* RAIL NAVIGATION */}
          <nav className="flex w-full flex-1 flex-col items-center gap-2 overflow-y-auto py-4">

            {menuGroups.map((group) => {
              const Icon = group.icon;

              const selected = activeGroup === group.title;
              const routeActive = activeRail === group.title;

              return (
                <button
                  key={group.title}
                  type="button"
                  onClick={() => togglePanel(group.title)}
                  title={group.title}
                  aria-expanded={selected}
                  className={`
                    group flex w-[62px] flex-col
                    items-center justify-center gap-1
                    rounded-xl px-1 py-2
                    transition-all duration-150
                    ${
                      selected
                        ? "bg-white text-[#476C89] shadow-sm"
                        : routeActive
                          ? "text-[#476C89]"
                          : "text-slate-500 hover:bg-white/70 hover:text-slate-800"
                    }
                  `}
                >
                  <Icon
                    size={21}
                    strokeWidth={
                      selected || routeActive ? 2.2 : 1.8
                    }
                  />

                  <span className="w-full truncate text-center text-[9px] font-medium">
                    {group.shortLabel}
                  </span>
                </button>
              );
            })}

            {/* SETTINGS */}
            <button
              type="button"
              onClick={() => togglePanel("SETTINGS")}
              title="Settings"
              aria-expanded={showSettings}
              className={`
                mt-2 flex w-[62px] flex-col items-center
                justify-center gap-1 rounded-xl px-1 py-2
                transition-all duration-150
                ${
                  showSettings
                    ? "bg-white text-[#476C89] shadow-sm"
                    : isSettingsActive
                      ? "text-[#476C89]"
                      : "text-slate-500 hover:bg-white/70 hover:text-slate-800"
                }
              `}
            >
              <Settings size={21} />

              <span className="text-[9px] font-medium">
                Settings
              </span>
            </button>
          </nav>

          {/* RAIL FOOTER */}
          <div className="flex h-14 w-full items-center justify-center border-t border-[#DCE3E9]">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E3EDF4] text-xs font-bold text-[#476C89]">
              AD
            </div>
          </div>
        </div>

        {/* ==================================
            SECOND PANEL
        ================================== */}

        <div
          style={{
            width: activeGroup ? "250px" : "0px",
            minWidth: activeGroup ? "250px" : "0px",
          }}
          aria-hidden={!activeGroup}
          className={`
            flex shrink-0 flex-col
            overflow-hidden bg-[#F8FAFC]
            transition-[width,min-width,opacity]
            duration-200 ease-in-out
            ${
              activeGroup
                ? "opacity-100"
                : "pointer-events-none opacity-0"
            }
          `}
        >

          {/* PANEL HEADER */}
          <div className="flex h-[68px] min-w-[250px] shrink-0 items-center justify-between border-b border-[#DCE3E9] px-4">

            <div className="flex min-w-0 items-center gap-3">

              {selectedGroup && (
                <>
                  {(() => {
                    const Icon = selectedGroup.icon;

                    return (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E3EDF4] text-[#476C89]">
                        <Icon size={19} />
                      </div>
                    );
                  })()}

                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold tracking-wide text-slate-700">
                      {selectedGroup.title}
                    </p>

                    <p className="text-[10px] text-slate-400">
                      Budget Management
                    </p>
                  </div>
                </>
              )}

              {showSettings && (
                <>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E3EDF4] text-[#476C89]">
                    <Settings size={19} />
                  </div>

                  <div>
                    <p className="text-[12px] font-bold text-slate-700">
                      SETTINGS
                    </p>

                    <p className="text-[10px] text-slate-400">
                      System Configuration
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* CLOSE PANEL */}
            <button
              type="button"
              onClick={collapsePanel}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#EDF2F6] hover:text-slate-700"
              title="Close panel"
              aria-label="Close panel"
            >
              <X size={17} />
            </button>
          </div>

          {/* PANEL MENU */}
          <nav className="min-w-[250px] flex-1 overflow-y-auto px-3 py-5">

            {selectedGroup && (
              <>
                <p className="mb-3 px-3 text-[10px] font-bold tracking-wider text-slate-400">
                  {selectedGroup.title}
                </p>

                {renderMenuItems(selectedGroup.items)}
              </>
            )}

            {showSettings && (
              <>
                <p className="mb-3 px-3 text-[10px] font-bold tracking-wider text-slate-400">
                  CONFIGURATION
                </p>

                {renderMenuItems(settingsItems)}
              </>
            )}
          </nav>

          {/* PANEL FOOTER */}
          <div className="min-w-[250px] shrink-0 border-t border-[#DCE3E9] p-3">
            <div className="rounded-lg bg-[#EDF2F6] p-3">
              <p className="text-xs font-semibold text-slate-700">
                Budget Administration
              </p>

              <p className="mt-1 text-[10px] text-slate-500">
                Financial Management System
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* ======================================
          MAIN CONTENT
      ====================================== */}

      <div className="flex min-w-0 flex-1 flex-col">

        {/* TOP HEADER */}
        <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between border-b border-[#DCE3E9] bg-white px-4 md:px-6">

          <div className="flex items-center gap-3">

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="text-slate-600 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="text-sm font-semibold text-slate-700">
                Budget Management System
              </p>

              <p className="text-[11px] text-slate-400">
                Office System / Budget
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:block">
              Fiscal Year 2026
            </span>

            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E3EDF4] text-xs font-bold text-[#476C89]">
              AD
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
