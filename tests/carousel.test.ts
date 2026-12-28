import { describe, expect, test } from "bun:test";
import { nearest, turn } from "../src/scripts/carousel.ts";

describe("carousel", () => {
  // Five cards, two in view: the last two share the end of the track.
  const stops = [0, 500, 1000, 1500, 1500];

  test("moves one card at a time", () => {
    expect(turn(stops, 0, 1)).toBe(1);
    expect(turn(stops, 2, -1)).toBe(1);
  });

  test("goes round at both ends, without repeating the last stop", () => {
    expect(turn(stops, 3, 1)).toBe(0);
    expect(turn(stops, 4, 1)).toBe(0);
    expect(turn(stops, 0, -1)).toBe(3);
  });

  test("stays put when every card fits", () => {
    expect(turn([0, 0, 0], 0, 1)).toBe(0);
    expect(turn([0, 0, 0], 0, -1)).toBe(0);
  });

  test("knows the closest card after a swipe", () => {
    expect(nearest(stops, 540)).toBe(1);
    expect(nearest(stops, 1499.5)).toBe(3);
  });
});
