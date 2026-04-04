import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  MessageSquarePlus,
  FileText,
  Users,
  BookOpen,
  Settings,
  Menu,
  X,
  FilePlus2,
  Wind,
  Home,
  Bot,
} from "lucide-react";
import { LARRY_AVATAR } from "../../../shared/larry";
import { LOGO_WHITE } from "../../../shared/logos";

const NAV_ITEMS = [
  { path: "/", icon: MessageSquarePlus, label: "New Job", description: "Start a conversation" },
  { path: "/operator", icon: Bot, label: "Operator", description: "Internal business assistant" },
  { path: "/documents", icon: FileText, label: "Documents", description: "All PDFs & estimates" },
  { path: "/customers", icon: Users, label: "Customers", description: "HCP customer list" },
  { path: "/pricebook", icon: BookOpen, label: "Pricebook", description: "Search items & pricing" },
  { path: "/generate", icon: FilePlus2, label: "Create Document", description: "Estimates, bids & reports" },
  { path: "/duct-estimate", icon: Wind, label: "Duct Cleaning", description: "Onsite & remote estimates" },
  { path: "/settings", icon: Settings, label: "Settings", description: "HCP & preferences" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close sidebar on navigation (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);

  // Close sidebar on escape
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const isActive = (path: string) => {
    if (path === "/") return location === "/";
    return location.startsWith(path);
  };

  return (
    <div className="flex h-dvh bg-[#f8f9fb] overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden backdrop-blur-[2px]"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ─── Sidebar ─── */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-[240px] bg-[#1a3558] flex flex-col
          transform transition-transform duration-200 ease-out
          lg:relative lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Logo area */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-white/8">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 flex-1 min-w-0 text-left hover:opacity-80 transition-opacity"
            title="Go home"
          >
            <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto opacity-90 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="font-bold text-white text-[13px] block leading-tight tracking-tight">Polar Air</span>
              <span className="text-[10px] text-blue-300/50 font-medium">Field Tools v2</span>
            </div>
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-2 px-2.5 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`
                  w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all duration-150
                  ${active
                    ? "bg-white/12 text-white"
                    : "text-blue-200/60 hover:bg-white/6 hover:text-blue-100"
                  }
                `}
              >
                <item.icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-white" : "text-blue-300/50"}`} />
                <div className="min-w-0">
                  <span className={`text-[13px] block leading-tight ${active ? "font-semibold" : "font-medium"}`}>
                    {item.label}
                  </span>
                  <span className="text-[10px] opacity-40 leading-tight block mt-0.5">{item.description}</span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/6">
          <div className="flex items-center gap-1.5 text-blue-300/40 text-[10px]">
            <img src={LARRY_AVATAR} alt="Larry" className="w-3.5 h-3.5 rounded-full object-cover opacity-60" />
            <span>Powered by Larry</span>
          </div>
        </div>
      </aside>

      {/* ─── Main content area ─── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <header className="lg:hidden bg-[#1a3558] text-white px-3 py-2 flex items-center gap-2.5 shrink-0 z-30">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors active:bg-white/15"
          >
            <Menu className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-5 opacity-90" />
          <span className="font-semibold text-[13px] tracking-tight flex-1">Polar Air</span>
          {/* Home button — always accessible on mobile */}
          {location !== "/" && (
            <button
              onClick={() => navigate("/")}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors active:bg-white/15"
              title="Go home"
            >
              <Home className="h-5 w-5" />
            </button>
          )}
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
