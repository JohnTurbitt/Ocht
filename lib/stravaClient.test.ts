import { beforeEach, describe, expect, it, vi } from "vitest";
import { getActivities } from "./stravaClient";
import * as tokens from "./stravaTokens"; // This will be mocked below

vi.mock("./stravaTokens", () => ({
  getValidAccessToken: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(tokens.getValidAccessToken).mockReset();
});

describe("getActivities", () => {
  it("passes perPage and after as query params", async () => {
    vi.mocked(tokens.getValidAccessToken).mockResolvedValue("tok_abc");
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    }) as never;

    await getActivities("user_1", { perPage: 200, after: 1700000000 });

    const calledUrl = (vi.mocked(fetch).mock.calls[0][0] as string);
    expect(calledUrl).toContain("per_page=200");
    expect(calledUrl).toContain("after=1700000000");
  });
});
