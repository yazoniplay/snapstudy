import {
  getHomeLoading,
  setHomeLoading,
  subscribeHomeLoading,
} from "../../lib/home-loading-state";

describe("home loading state", () => {
  test("stores and returns the current loading value", () => {
    setHomeLoading(true);
    expect(getHomeLoading()).toBe(true);
    setHomeLoading(false);
    expect(getHomeLoading()).toBe(false);
  });

  test("notifies subscribers and stops after unsubscribe", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeHomeLoading(listener);

    setHomeLoading(true);
    expect(listener).toHaveBeenLastCalledWith(true);

    unsubscribe();
    setHomeLoading(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
