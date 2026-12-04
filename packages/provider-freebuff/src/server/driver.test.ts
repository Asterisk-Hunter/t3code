import { expect, it } from "vite-plus/test";

import { FreebuffDriver } from "./driver.ts";

it("leaves the binary path unset so desktop resolution or PATH can supply it", () => {
  expect(FreebuffDriver.defaultConfig()).toEqual({});
});
