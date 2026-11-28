import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { useSettings } from "../../hooks/useApi";
import { applyTheme } from "../../utils/helpers";

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const { data: settingsData } = useSettings();

  // Apply theme whenever the user's appearance settings load or change
  useEffect(() => {
    const appearanceTheme = settingsData?.appearance?.theme;
    if (typeof appearanceTheme === "string") applyTheme(appearanceTheme);
  }, [settingsData]);

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f8f6]">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar
          onMobileMenuOpen={() => setMobileOpen(true)}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode(!darkMode)}
        />
        <main className="flex-1 overflow-y-auto bg-[#f4f8f6] p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
