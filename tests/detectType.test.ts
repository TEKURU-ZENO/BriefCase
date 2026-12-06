import { describe, expect, it } from "vitest";
import { detectType } from "../lib/detectType";

describe("detectType", () => {
  it("detects keyword rules for known types", () => {
    expect(detectType("We need an iOS and Android app for our members.")).toBe("mobile_app");
  });

  it("uses the model type when keyword scores tie", () => {
    expect(detectType("A website and dashboard for the team.", "website")).toBe("website");
    expect(detectType("A website and dashboard for the team.", "dashboard")).toBe("dashboard");
  });

  it("uses the model type when no keyword rule matches", () => {
    expect(detectType("A new digital experience for our team.", "brand")).toBe("brand");
  });

  it("does not match type keywords inside larger words", () => {
    expect(detectType("The onsite process is manageable.")).toBe("other");
  });
});
