import { spring, springConfig } from "../../lib/motion";

describe("springConfig", () => {
  it("converts Apple response and damping fraction to stiffness and damping", () => {
    const { stiffness, damping, mass } = springConfig(0.5, 1);
    expect(mass).toBe(1);
    expect(stiffness).toBeCloseTo(157.91, 1);
    expect(damping).toBeCloseTo(25.13, 1);
  });

  it("is critically damped at dampingFraction 1 and underdamped below it", () => {
    const ratio = (c: { stiffness: number; damping: number; mass: number }) => c.damping / (2 * Math.sqrt(c.stiffness * c.mass));
    expect(ratio(spring.smooth)).toBeCloseTo(1, 5);
    expect(ratio(spring.snappy)).toBeLessThan(1);
    expect(ratio(spring.bouncy)).toBeLessThan(ratio(spring.snappy));
  });

  it("makes lower response values stiffer", () => {
    expect(spring.snappy.stiffness).toBeGreaterThan(spring.smooth.stiffness);
  });
});
