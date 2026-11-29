import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { db, resetDb, fakeClient } from "./fakeSupabase.js";
import { renderAt } from "./helpers.jsx";

vi.mock("../../src/lib/supabase", () => ({
  get supabase() { return db.configured ? fakeClient : null; },
  get isSupabaseConfigured() { return db.configured; },
}));
beforeEach(() => { resetDb(); vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "warn").mockImplementation(() => {}); });
const signIn = (role) => { db.session = { user: { id: "u1" } }; db.profile = { full_name: "T", role }; };

describe("SYSTEM: admin portal access control", () => {
  it("shows the login form when signed out", async () => {
    renderAt("/admin");
    expect(await screen.findByRole("heading", { name: /Admin portal/i })).toBeInTheDocument();
  });
  it("blocks a signed-in user whose profile role is not an admin role", async () => {
    signIn("member");
    renderAt("/admin");
    expect(await screen.findByText(/Access denied/i)).toBeInTheDocument();
  });
  it("blocks a signed-in user with no profile row", async () => {
    db.session = { user: { id: "u1" } }; db.profile = null;
    renderAt("/admin");
    expect(await screen.findByText(/Access denied/i)).toBeInTheDocument();
  });
  it("editor does not see Site Settings or Security navigation", async () => {
    signIn("editor");
    renderAt("/admin");
    await screen.findAllByText(/Events & Initiatives/);
    expect(screen.queryByText("Site Settings")).not.toBeInTheDocument();
    expect(screen.queryByText(/Security & Administration/i)).not.toBeInTheDocument();
  });
  it("super admin sees Site Settings and Security navigation", async () => {
    signIn("super_admin");
    renderAt("/admin");
    expect((await screen.findAllByText("Site Settings")).length).toBeGreaterThan(0);
  });
  it("editor with a stale 'settings' value in localStorage falls back to overview", async () => {
    signIn("editor"); localStorage.setItem("mcs-css-admin-active-section-v1", "settings");
    renderAt("/admin");
    await waitFor(() => expect(localStorage.getItem("mcs-css-admin-active-section-v1")).toBe("overview"));
  });
  it("[BUG-PROBE] super admin's last-open 'settings' tab should survive a refresh", async () => {
    signIn("super_admin"); localStorage.setItem("mcs-css-admin-active-section-v1", "settings");
    renderAt("/admin");
    await screen.findAllByText("Site Settings");
    await waitFor(() => expect(localStorage.getItem("mcs-css-admin-active-section-v1")).toBe("settings"));
  });
  it("shows a configuration error when Supabase is not configured", async () => {
    db.configured = false;
    renderAt("/admin");
    expect(await screen.findByText(/Configuration missing/i)).toBeInTheDocument();
  });
});
