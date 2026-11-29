import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { db, resetDb, fakeClient } from "./fakeSupabase.js";
import { renderAt, ev } from "./helpers.jsx";

vi.mock("../../src/lib/supabase", () => ({
  get supabase() { return db.configured ? fakeClient : null; },
  get isSupabaseConfigured() { return db.configured; },
}));
beforeEach(() => { resetDb(); vi.spyOn(console, "error").mockImplementation(() => {}); });
const timed = async (label, fn) => { const t = performance.now(); await fn(); const ms = Math.round(performance.now() - t); console.log(`[STRESS] ${label}: ${ms} ms`); return ms; };

describe("STRESS: large datasets (render cost in jsdom)", () => {
  it("events page with 1,000 events", async () => {
    db.tables.events = Array.from({ length: 1000 }, (_, i) => ev(i));
    const ms = await timed("1000 events", async () => { renderAt("/events"); await screen.findByText("Event 999", {}, { timeout: 25000 }); });
    expect(document.querySelectorAll(".event-card").length).toBe(1000);
    expect(ms).toBeLessThan(20000);
  });
  it("gallery with 3,000 images (1,000 events x 2 + 1,000 standalone)", async () => {
    db.tables.events = Array.from({ length: 1000 }, (_, i) => ev(i));
    db.tables.gallery_items = Array.from({ length: 1000 }, (_, i) => ({ id: `g${i}`, title: `G${i}`, image_url: `https://img.test/g${i}.jpg` }));
    await timed("3000 gallery images", async () => { renderAt("/gallery"); await waitFor(() => expect(document.querySelectorAll(".gallery-grid figure").length).toBe(3000), { timeout: 25000 }); });
    const imgs = document.querySelectorAll(".gallery-grid img");
    const lazy = [...imgs].filter(i => i.getAttribute("loading") === "lazy").length;
    console.log(`[STRESS] gallery <img> with loading=lazy: ${lazy}/${imgs.length}`);
    expect(lazy).toBeGreaterThan(0);
  });
  it("hostile payloads: 50k-char title, emoji, RTL, malformed ratios", async () => {
    db.tables.events = [ev(1, { title: "A".repeat(50000), cover_image_aspect_ratio: "garbage" }), ev(2, { title: "مرحبا 🌍🎉", summary: null, description: null })];
    renderAt("/events");
    await screen.findByText("مرحبا 🌍🎉");
  });
});
