import { describe, expect, test } from "bun:test";
import { deriveStage, formatRemaining, progressOf } from "./deriveStage";

describe("deriveStage", () => {
  test.each([
    [0.199, "nebula"],
    [0.200, "protostar"],
    [0.399, "protostar"],
    [0.400, "main-sequence"],
    [0.679, "main-sequence"],
    [0.680, "red-giant"],
    [0.879, "red-giant"],
    [0.880, "supernova"],
    [0, "nebula"],
    [1, "supernova"],
    [1.5, "supernova"],
    [-0.1, "nebula"],
    [NaN, "nebula"],
    [Infinity, "supernova"],
    [-Infinity, "nebula"],
  ])("maps focus progress %p to %s", (progress, stage) => {
    expect(deriveStage(progress, "focus")).toBe(stage);
  });

  test.each([0, 0.5, 1, NaN])("maps break progress %p to Cooling Nebula", (progress) => {
    expect(deriveStage(progress, "break")).toBe("cooling-nebula");
  });

  test.each([
    [300, "protostar"],
    [600, "main-sequence"],
    [1019, "main-sequence"],
    [1020, "red-giant"],
    [1320, "supernova"],
  ])("maps %i elapsed seconds in a 25-minute focus session to %s", (elapsed, stage) => {
    expect(deriveStage(progressOf(elapsed, 1500), "focus")).toBe(stage);
  });
});

describe("progressOf", () => {
  test.each([
    [750, 1500, 0.5],
    [20, 0, 0],
    [20, -10, 0],
    [2000, 1500, 1],
    [-10, 1500, 0],
    [NaN, 1500, 0],
    [Infinity, 1500, 0],
    [20, Infinity, 0],
  ])("maps elapsed %p and total %p to %p", (elapsed, total, progress) => {
    expect(progressOf(elapsed, total)).toBe(progress);
  });
});

describe("formatRemaining", () => {
  test.each([
    [0, 1500, "25:00"],
    [0.4, 1500, "25:00"],
    [1440.25, 1500, "01:00"],
    [1499.2, 1500, "00:01"],
    [1500, 1500, "00:00"],
    [2000, 1500, "00:00"],
    [-0.4, 1500, "25:00"],
    [0, 5400, "90:00"],
    [0, 6000, "100:00"],
    [NaN, 1500, "00:00"],
    [0, 0, "00:00"],
    [0, -10, "00:00"],
    [0, Infinity, "00:00"],
  ])("formats elapsed %p and total %p as %s", (elapsed, total, remaining) => {
    expect(formatRemaining(elapsed, total)).toBe(remaining);
  });
});
