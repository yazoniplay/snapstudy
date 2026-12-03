import {
  getHomeLoading,
  setHomeLoading,
  subscribeHomeLoading,
} from "../../lib/home-loading-state";
import {
  requestMobileSidebarOpen,
  subscribeMobileSidebarOpen,
} from "../../lib/mobile-sidebar-state";

describe("home loading state", () => {
  beforeEach(() => {
    setHomeLoading(true);
  });

  test("starts in the loading state and exposes updates", () => {
    expect(getHomeLoading()).toBe(true);

    setHomeLoading(false);

    expect(getHomeLoading()).toBe(false);
  });

  test("notifies subscribers when loading changes", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeHomeLoading(listener);

    setHomeLoading(false);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(false);

    unsubscribe();
    setHomeLoading(true);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("does not notify a listener after it unsubscribes", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeHomeLoading(listener);

    unsubscribe();
    setHomeLoading(false);

    expect(listener).not.toHaveBeenCalled();
  });
});

describe("mobile sidebar open events", () => {
  test("notifies subscribers when an open is requested", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeMobileSidebarOpen(listener);

    requestMobileSidebarOpen();

    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  test("stops notifying after unsubscribe", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeMobileSidebarOpen(listener);

    unsubscribe();
    requestMobileSidebarOpen();

    expect(listener).not.toHaveBeenCalled();
  });
});
