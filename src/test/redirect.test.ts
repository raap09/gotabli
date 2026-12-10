import { describe, it, expect } from "vitest";
import { getSafeRedirect } from "@/lib/redirect";

describe("getSafeRedirect", () => {
  it("accepts internal paths with query", () => {
    expect(getSafeRedirect("/admin/reservas?x=1")).toBe("/admin/reservas?x=1");
  });
  it("rejects empty and null", () => {
    expect(getSafeRedirect(null)).toBeNull();
    expect(getSafeRedirect("")).toBeNull();
  });
  it("rejects external and protocol-relative URLs", () => {
    expect(getSafeRedirect("https://evil.com")).toBeNull();
    expect(getSafeRedirect("//evil.com")).toBeNull();
    expect(getSafeRedirect("/x?u=https://evil.com")).toBeNull();
    expect(getSafeRedirect("admin")).toBeNull();
  });
  it("rejects auth pages", () => {
    for (const p of ["/login", "/signup?redirect=/a", "/forgot-password", "/reset-password/x"]) {
      expect(getSafeRedirect(p)).toBeNull();
    }
    expect(getSafeRedirect("/loginhelp")).toBe("/loginhelp");
  });
});
