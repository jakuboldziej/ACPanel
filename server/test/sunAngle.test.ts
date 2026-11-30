import { describe, expect, it } from "vitest";
import { timeFromSunAngle } from "../src/modules/public/status.js";

describe("timeFromSunAngle", () => {
  it("converts AC sun angles to clock time", () => {
    expect(timeFromSunAngle(0)).toBe("13:00");
    expect(timeFromSunAngle(16)).toBe("14:00");
    expect(timeFromSunAngle(-44)).toBe("10:15");
    expect(timeFromSunAngle(-80)).toBe("08:00");
  });
});
