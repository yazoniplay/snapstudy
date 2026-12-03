import {
  requestMobileSidebarOpen,
  subscribeMobileSidebarOpen,
} from "../../lib/mobile-sidebar-state";

describe("mobile sidebar open events", () => {
  test("notifies subscribed listeners", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeMobileSidebarOpen(listener);

    requestMobileSidebarOpen();

    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  test("does not notify after unsubscribe", () => {
    const listener = jest.fn();
    const unsubscribe = subscribeMobileSidebarOpen(listener);
    unsubscribe();

    requestMobileSidebarOpen();

    expect(listener).not.toHaveBeenCalled();
  });
});
