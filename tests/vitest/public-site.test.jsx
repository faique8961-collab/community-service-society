import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, waitFor, within, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db, resetDb, fakeClient } from "./fakeSupabase.js";
import { renderAt, ev } from "./helpers.jsx";

vi.mock("../../src/lib/supabase", () => ({
  get supabase() { return db.configured ? fakeClient : null; },
  get isSupabaseConfigured() { return db.configured; },
}));
import { usePublishedEvents } from "../../src/hooks/usePublishedEvents.js";

beforeEach(() => { resetDb(); vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "warn").mockImplementation(() => {}); });

describe("UNIT: usePublishedEvents mapping", () => {
  it("de-duplicates images and applies defaults", async () => {
    db.tables.events = [ev(1, { gallery_urls: ["https://img.test/e1-cover.jpg", "https://img.test/x.jpg"], cover_image_aspect_ratio: null, gallery_image_settings: null })];
    const { result } = renderHook(() => usePublishedEvents());
    await waitFor(() => expect(result.current.loading).toBe(false));
    const e = result.current.events[0];
    expect(e.images).toEqual(["https://img.test/e1-cover.jpg", "https://img.test/x.jpg"]);
    expect(e.coverImageAspectRatio).toBe("4:3");
    expect(e.imageSettings).toEqual({});
    expect(e.id).toBe("event-1");
  });
  it("tolerates gallery_urls that is not an array", async () => {
    db.tables.events = [ev(1, { gallery_urls: "oops", cover_image_url: null })];
    const { result } = renderHook(() => usePublishedEvents());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.events[0].images).toEqual([]);
  });
  it("reports an error when unconfigured", async () => {
    db.configured = false;
    const { result } = renderHook(() => usePublishedEvents());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatch(/not configured/i);
  });
});

describe("SYSTEM: public routes", () => {
  it("home shows hero, announcement, and only the first 3 events", async () => {
    db.tables.events = [1, 2, 3, 4, 5].map(i => ev(i));
    db.tables.announcements = [{ id: "a1", title: "Blood drive!", body: "Join us", published_at: "2026-02-01T00:00:00Z" }];
    renderAt("/");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Small acts/);
    await screen.findByText("Event 1");
    expect(screen.getByText("Event 3")).toBeInTheDocument();
    expect(screen.queryByText("Event 4")).not.toBeInTheDocument();
    expect(screen.getByText("Blood drive!")).toBeInTheDocument();
  });
  it("events list + detail + back link", async () => {
    db.tables.events = [ev(1), ev(2)];
    renderAt("/events/event-2");
    expect(await screen.findByRole("heading", { level: 1, name: "Event 2" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /Event 2 photograph/ }).length).toBe(2);
    expect(screen.getByText(/Back to events/)).toHaveAttribute("href", "/events");
  });
  it("unknown event slug and unknown route both show 404", async () => {
    db.tables.events = [ev(1)];
    renderAt("/events/nope");
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
    renderAt("/totally/unknown");
    expect((await screen.findAllByText("Page not found")).length).toBeGreaterThan(0);
  });
  it("events page shows an error and retry refetches", async () => {
    db.errors.events = "boom";
    renderAt("/events");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/could not load/i);
    delete db.errors.events; db.tables.events = [ev(1)];
    await userEvent.click(within(alert).getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Event 1")).toBeInTheDocument();
  });
  it("empty states render without crashing", async () => {
    renderAt("/events");
    expect(await screen.findByText(/no published activities/i)).toBeInTheDocument();
  });
  it("unconfigured backend degrades gracefully on every public route", async () => {
    db.configured = false;
    for (const p of ["/", "/about", "/events", "/team", "/gallery", "/get-involved"]) {
      const { unmount } = renderAt(p);
      await waitFor(() => expect(document.querySelector("main")).toBeInTheDocument());
      unmount();
    }
  });
  it("team groups members by role and puts President first", async () => {
    db.tables.team_members = [
      { id: "1", name: "Pres", position: "President", sort_order: 1 },
      { id: "2", name: "VP One", position: "Vice President", sort_order: 2 },
      { id: "3", name: "Media Guy", position: "Secretary Media Covering", sort_order: 3 },
      { id: "4", name: "Odd Role", position: "Treasurer", sort_order: 4 },
    ];
    renderAt("/team");
    expect(await screen.findByText("Pres")).toBeInTheDocument();
    expect(screen.getByText("Vice Presidents")).toBeInTheDocument();
    expect(screen.getByText("Secretary Media")).toBeInTheDocument();
    expect(screen.getByText("Other Office-Bearers")).toBeInTheDocument();
  });
  it("[BUG-PROBE] team page must not white-screen when a member has a null position", async () => {
    db.tables.team_members = [{ id: "1", name: "No Role", position: null, sort_order: 1 }];
    renderAt("/team");
    await waitFor(() => expect(screen.getByText("No Role")).toBeInTheDocument());
  });
  it("gallery shows a URL only once when shared by event and gallery", async () => {
    db.tables.events = [ev(1, { cover_image_url: "https://img.test/same.jpg", gallery_urls: [] })];
    db.tables.gallery_items = [{ id: "g1", title: "Dup", image_url: "https://img.test/same.jpg" }, { id: "g2", title: "Uniq", image_url: "https://img.test/u.jpg" }];
    renderAt("/gallery");
    await waitFor(() => expect(document.querySelectorAll(".gallery-grid figure").length).toBe(2));
  });
  it("get-involved builds a clean tel: link", async () => {
    db.tables.site_settings = [{ key: "site_content", value: { contact: { presidentPhone: "+92 300-123 4567" } } }];
    renderAt("/get-involved");
    const link = await screen.findByRole("link", { name: "+92 300-123 4567" });
    expect(link).toHaveAttribute("href", "tel:+923001234567");
  });
});

describe("SECURITY: hostile content from the database", () => {
  it("renders HTML in titles as inert text", async () => {
    db.tables.events = [ev(1, { title: "<img src=x onerror=alert(1)>" })];
    renderAt("/events");
    await screen.findByText("<img src=x onerror=alert(1)>");
    expect(document.querySelector("img[onerror]")).toBeNull();
  });
  it("announcement javascript: URL is not rendered as a live script link", async () => {
    db.tables.announcements = [{ id: "a", title: "T", body: "B", action_label: "Click", action_url: "javascript:alert(document.cookie)" }];
    renderAt("/");
    const a = await screen.findByRole("link", { name: /Click/ });
    expect(a.getAttribute("href")).not.toMatch(/^javascript:alert/i);
  });
  it("homepage CTA javascript: URL is not rendered as a live script link", async () => {
    db.tables.site_settings = [{ key: "homepage", value: { primaryCtaUrl: "javascript:alert(1)", primaryCtaLabel: "Go" } }];
    renderAt("/");
    const a = await screen.findByRole("link", { name: /Go/ });
    expect(a.getAttribute("href")).not.toMatch(/^javascript:alert/i);
  });
  it("[BUG-PROBE] protocol-relative CTA (//evil.com) must not be treated as an internal route", async () => {
    db.tables.site_settings = [{ key: "homepage", value: { primaryCtaUrl: "//evil.example", primaryCtaLabel: "Go" } }];
    renderAt("/");
    const a = await screen.findByRole("link", { name: /Go/ });
    expect(a).toHaveAttribute("target", "_blank");
  });
});
