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
  Sparkles,
} from "lucide-react";
import { LOGO_WHITE } from "../../../shared/logos";

const NAV_ITEMS = [
  { path: "/", icon: MessageSquarePlus, label: "New Job", description: "Start a conversation" },
  { path: "/documents", icon: FileText, label: "Documents", description: "All PDFs & estimates" },
  { path: "/customers", icon: Users, label: "Customers", description: "HCP customer list" },
  { path: "/pricebook", icon: BookOpen, label: "Pricebook", description: "Search items & pricing" },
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
    <div className="flex h-dvh bg-slate-50 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-[260px] bg-[#1e3f6e] flex flex-col
          transform transition-transform duration-200 ease-out
          lg:relative lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Logo area */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
          <img src={LOGO_WHITE} alt="Polar Air" className="h-8 w-auto" />
          <div className="flex-1 min-w-0">
            <span className="font-bold text-white text-sm block leading-tight">Polar Air</span>
            <span className="text-[10px] text-blue-300/70">Field Tools v2</span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 rounded text-white/60 hover:text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all
                  ${active
                    ? "bg-white/15 text-white shadow-sm"
                    : "text-blue-200/80 hover:bg-white/8 hover:text-white"
                  }
                `}
              >
                <item.icon className={`h-5 w-5 shrink-0 ${active ? "text-white" : "text-blue-300/60"}`} />
                <div className="min-w-0">
                  <span className={`text-sm block leading-tight ${active ? "font-semibold" : "font-medium"}`}>
                    {item.label}
                  </span>
                  <span className="text-[10px] opacity-50 leading-tight block">{item.description}</span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10">
          <div className="flex items-center gap-2 text-blue-300/50 text-[10px]">
            <Sparkles className="h-3 w-3" />
            <span>AI-powered HVAC tools</span>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <header className="lg:hidden bg-[#2B5797] text-white px-4 py-2.5 flex items-center gap-3 shrink-0 shadow-md z-30">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-6" />
          <span className="font-semibold text-sm flex-1">Polar Air</span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
