"use client";

import { useEffect, useRef } from "react";

export function DashboardSky() {
  const moonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const moon = moonRef.current;
    const sky = moon?.parentElement;
    if (!moon || !sky) return;
    const dashboard = sky.parentElement;
    if (!dashboard) return;

    let roll = 0;
    let destination = "";

    function pick(event: Event) {
      if (!moon || !sky || !(event.target instanceof Element)) return;
      const target = event.target.closest("[data-sky-target]");
      if (!target) return;
      if (event.type === "focusin" && !target.matches(":focus-visible")) return;
      if (
        event instanceof MouseEvent &&
        (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      ) return;

      const { width, height } = sky.getBoundingClientRect();
      const bounds = target.getBoundingClientRect();
      const position = moon.getBoundingClientRect();
      const sidebar = target.closest("aside")?.getBoundingClientRect();
      const radius = position.width / 2;
      // Keep the moon on the workspace side of the sidebar, including when it stacks.
      let anchorX = bounds.left + bounds.width / 2;
      let anchorY = bounds.top + bounds.height / 2;
      if (sidebar) {
        if (sidebar.width < width / 2) anchorX = sidebar.right + radius;
        else anchorY = Math.max(anchorY, sidebar.bottom + radius / 2);
      }
      const x = Math.max(radius, Math.min(width - radius, anchorX));
      const y = Math.max(110, Math.min(height - 65, anchorY));
      const nextDestination = `${x},${y}`;
      if (nextDestination === destination) return;
      const dx = x - position.left - radius;
      const dy = y - position.top - radius;
      if (Math.hypot(dx, dy) < 2) return;

      destination = nextDestination;
      roll += (Math.hypot(dx, dy) / radius) * (180 / Math.PI) * (dx < 0 ? -1 : 1);
      moon.style.setProperty("--moon-x", `${100 * x / width}%`);
      moon.style.setProperty("--moon-y", `${100 * y / height}%`);
      moon.style.setProperty("--moon-roll", `${roll}deg`);
    }

    dashboard.addEventListener("click", pick);
    dashboard.addEventListener("focusin", pick);
    return () => {
      dashboard.removeEventListener("click", pick);
      dashboard.removeEventListener("focusin", pick);
    };
  }, []);

  return (
    <div className="dashboard-sky" aria-hidden="true">
      <div className="dashboard-sky-stars" />
      <div ref={moonRef} className="dashboard-sky-position">
        <div className="dashboard-sky-orbit" />
        <div className="dashboard-sky-moon" />
      </div>
    </div>
  );
}
