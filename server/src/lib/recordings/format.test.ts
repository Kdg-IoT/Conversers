import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  formatSeconds,
  languageLabel,
  parseSegments,
  statusLabel,
} from "./format";

describe("parseSegments", () => {
  it("returns valid segments", () => {
    expect(parseSegments([{ start: 0, end: 1.5, text: "Hallo" }])).toEqual([
      { start: 0, end: 1.5, text: "Hallo" },
    ]);
  });

  it("returns an empty list for null or malformed data", () => {
    expect(parseSegments(null)).toEqual([]);
    expect(parseSegments({ start: 0 })).toEqual([]);
    expect(parseSegments([{ start: "0", end: 1, text: "x" }])).toEqual([]);
  });
});

describe("formatSeconds", () => {
  it("formats minutes and hours", () => {
    expect(formatSeconds(0)).toBe("0:00");
    expect(formatSeconds(65.9)).toBe("1:05");
    expect(formatSeconds(3725)).toBe("1:02:05");
  });

  it("treats negative values as zero", () => {
    expect(formatSeconds(-3)).toBe("0:00");
  });
});

describe("labels", () => {
  it("names statuses and languages", () => {
    expect(statusLabel("processing")).toBe("Transcribing");
    expect(languageLabel("fr")).toBe("French");
    expect(languageLabel("de")).toBe("DE");
    expect(languageLabel(null)).toBeNull();
  });
});

describe("formatDateTime", () => {
  it("uses Belgian time", () => {
    // 12:00 UTC in December is 13:00 in Brussels.
    expect(formatDateTime("2026-12-18T12:00:00Z")).toContain("13:00");
  });
});
