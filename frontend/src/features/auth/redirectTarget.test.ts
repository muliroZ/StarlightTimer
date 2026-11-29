import { expect, test } from "bun:test";
import { redirectTarget } from "./redirectTarget";

test.each([null, undefined, {}, { from: null }, { from: {} }, { from: { pathname: 42 } }])(
  "falls back to home for missing or invalid route state %j",
  (state) => {
    expect(redirectTarget(state)).toBe("/");
  },
);

test.each(["/", "/rota"])("preserves the internal path %s", (pathname) => {
  expect(redirectTarget({ from: { pathname } })).toBe(pathname);
});

test.each(["//evil.com", "/\\evil", "https://evil.com"])("rejects the external destination %s", (pathname) => {
  expect(redirectTarget({ from: { pathname } })).toBe("/");
});
