import { describe, expect, test } from "bun:test";
import { ApiError, falhaTransitoria } from "./client";

describe("falhaTransitoria", () => {
  test.each([0, 500, 502, 503, 504, 599])("retorna true para ApiError com status %i", (status) => {
    expect(falhaTransitoria(new ApiError(status, null))).toBe(true);
  });

  test.each([200, 400, 401, 404, 409, 422, 499, 600])("retorna false para ApiError com status %i", (status) => {
    expect(falhaTransitoria(new ApiError(status, null))).toBe(false);
  });

  test("retorna false para erros que nao sao ApiError", () => {
    expect(falhaTransitoria(new Error("falha"))).toBe(false);
    expect(falhaTransitoria(null)).toBe(false);
    expect(falhaTransitoria(undefined)).toBe(false);
    expect(falhaTransitoria({ status: 503 })).toBe(false);
    expect(falhaTransitoria("erro")).toBe(false);
  });
});
