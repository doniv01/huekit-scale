import { describe, it, expect } from "vitest";
import { scale, DEFAULT_STOPS } from "./index.js";

describe("scale", () => {
  describe("input forms", () => {
    it("accepts a hex string", () => {
      const s = scale("#3b82f6");
      expect(Object.keys(s)).toHaveLength(11);
      expect(s[500]).toMatch(/^oklch\(/);
    });

    it("accepts an OKLCH object", () => {
      const s = scale({ c: 0.19, h: 260 });
      expect(s[500]).toBe("oklch(0.602 0.19 260)");
    });

    it("accepts 3-digit hex", () => {
      const s = scale("#fff");
      expect(Object.keys(s)).toHaveLength(11);
    });

    it("throws on invalid hex", () => {
      expect(() => scale("not-a-color")).toThrow();
    });

    it("throws on invalid object", () => {
      // @ts-expect-error testing runtime guard
      expect(() => scale({ foo: "bar" })).toThrow();
    });
  });

  describe("output shape", () => {
    it("returns all 11 default stops", () => {
      const s = scale({ c: 0.1, h: 200 });
      expect(Object.keys(s)).toEqual(
        Object.keys(DEFAULT_STOPS).map(String)
      );
    });

    it("keeps hue and chroma constant across stops", () => {
      const s = scale({ c: 0.15, h: 145 });
      for (const key of Object.keys(s)) {
        expect(s[key]).toContain("0.15 145)");
      }
    });

    it("lightness decreases from 50 to 950", () => {
      const s = scale({ c: 0.12, h: 30 });
      const l50 = parseFloat(s[50].match(/oklch\(([\d.]+)/)![1]);
      const l950 = parseFloat(s[950].match(/oklch\(([\d.]+)/)![1]);
      expect(l50).toBeGreaterThan(l950);
    });
  });

  describe("options", () => {
    it("respects precision", () => {
      const s = scale({ c: 0.123456, h: 200.987 }, { precision: 2 });
      expect(s[500]).toBe("oklch(0.6 0.12 200.99)");
    });

    it("accepts custom stops", () => {
      const s = scale({ c: 0.1, h: 100 }, { stops: { light: 0.9, dark: 0.2 } });
      expect(Object.keys(s)).toEqual(["light", "dark"]);
      expect(s.light).toBe("oklch(0.9 0.1 100)");
      expect(s.dark).toBe("oklch(0.2 0.1 100)");
    });

    it("clamps out-of-range lightness", () => {
      const s = scale({ c: 0.1, h: 100 }, { stops: { over: 1.5, under: -0.3 } });
      expect(s.over).toBe("oklch(1 0.1 100)");
      expect(s.under).toBe("oklch(0 0.1 100)");
    });
  });

  describe("achromatic handling", () => {
    it("pins hue to 0 for gray input", () => {
      const s = scale("#808080");
      expect(s[500]).toContain(" 0)");
    });

    it("pins hue to 0 for white", () => {
      const s = scale("#ffffff");
      for (const key of Object.keys(s)) {
        expect(s[key]).toContain("0 0)");
      }
    });
  });
});
