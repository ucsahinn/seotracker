import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  inspectAndRecord,
  refreshIndexCoverage,
  inspectionsInLastDay,
} from "./GscIndexCoverageService";

// Real SQLite with every migration: what the upsert's conflict clause keeps,
// what the attempt ledger counts and what the property fence drops are the
// contract, and a mocked builder chain cannot see any of it.
const testDb = await vi.hoisted(async () =>
  (await import("@/server/test-support/sqlite-test-db")).createTestDb(),
);
const inspectUrls = vi.hoisted(() =>
  vi.fn<
    (input: {
      urls: string[];
      reserve: (site: string) => Promise<boolean>;
    }) => Promise<ReturnType<typeof answer> & { reservationError?: Error }>
  >(),
);

vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("@/db", () => ({ db: testDb.db }));
vi.mock("@/db/runBatch", () => testDb.runBatchModule);
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscService: {
    inspectUrls: async (input: {
      urls: string[];
      reserve: (site: string) => Promise<boolean>;
    }) => {
      const urls: string[] = [];
      for (const url of input.urls)
        if (await input.reserve("sc-domain:example.com")) urls.push(url);
      if (!urls.length)
        return { siteUrl: "sc-domain:example.com", results: [] };
      return inspectUrls({ ...input, urls });
    },
  },
}));

const SITE = "sc-domain:example.com";
const URL_A = "https://example.com/a";

function answer(url: string, verdict: string | null, siteUrl = SITE) {
  return {
    siteUrl,
    results: [
      verdict
        ? { url, result: { indexStatusResult: { verdict } } }
        : { url, result: null, error: "quota" },
    ],
  };
}

function inspection() {
  return testDb.database
    .prepare(
      "SELECT verdict, error, checked_at, last_attempt_at FROM gsc_url_inspections WHERE url = ?",
    )
    .get(URL_A);
}

beforeEach(() => {
  for (const table of [
    "gsc_connections",
    "gsc_url_inspections",
    "gsc_inspection_attempts",
  ]) {
    testDb.database.exec(`DELETE FROM ${table}`);
  }
  testDb.database
    .prepare(
      "INSERT INTO gsc_connections (id, project_id, organization_id, site_url, connected_by_user_id) VALUES ('c1', 'p1', 'o1', ?, 'u1')",
    )
    .run(SITE);
});

describe("refreshIndexCoverage", () => {
  it("reports what was reserved, not the batch size, when a page is off the property", async () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    testDb.database
      .prepare(
        "INSERT INTO audits (id, project_id, started_by_user_id, start_url) VALUES ('a1', 'p1', 'u1', ?)",
      )
      .run(URL_A);
    for (const [id, url] of [
      ["pg1", URL_A],
      ["pg2", "https://not-this-site.test/page"],
    ])
      testDb.database
        .prepare(
          "INSERT INTO audit_pages (id, audit_id, url) VALUES (?, 'a1', ?)",
        )
        .run(id, url);
    inspectUrls.mockResolvedValueOnce(answer(URL_A, "PASS"));

    const result = await refreshIndexCoverage({
      projectId: "p1",
      auditId: "a1",
      now,
    });

    expect(result).toEqual({
      inspected: 1,
      remaining: 0,
      quotaRemaining: 1999,
    });
  });
});

describe("inspectAndRecord", () => {
  it("persists successful answers before reporting a sibling reservation failure", async () => {
    const failure = new Error("D1 unavailable");
    inspectUrls.mockResolvedValueOnce({
      ...answer(URL_A, "PASS"),
      reservationError: failure,
    });
    await expect(
      inspectAndRecord({
        projectId: "p1",
        urls: [URL_A],
        now: new Date("2026-10-24T10:00:00Z"),
      }),
    ).rejects.toThrow(failure);
    expect(inspection()).toMatchObject({
      verdict: "PASS",
      checked_at: "2026-10-24T10:00:00.000Z",
    });
  });
  it("keeps a stored verdict, and the time it was given, when a later inspection fails", async () => {
    inspectUrls.mockResolvedValueOnce(answer(URL_A, "PASS"));
    await inspectAndRecord({
      projectId: "p1",
      urls: [URL_A],
      now: new Date("2026-06-01T10:00:00.000Z"),
    });

    inspectUrls.mockResolvedValueOnce(answer(URL_A, null));
    await inspectAndRecord({
      projectId: "p1",
      urls: [URL_A],
      force: true,
      now: new Date("2026-06-20T10:00:00.000Z"),
    });

    expect(inspection()).toMatchObject({
      verdict: "PASS",
      error: "quota",
      checked_at: "2026-06-01T10:00:00.000Z",
      last_attempt_at: "2026-06-20T10:00:00.000Z",
    });
  });

  it("counts a forced re-inspection of the same URL as another spent inspection", async () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    inspectUrls.mockResolvedValue(answer(URL_A, "PASS"));
    await inspectAndRecord({ projectId: "p1", urls: [URL_A], now });
    await inspectAndRecord({
      projectId: "p1",
      urls: [URL_A],
      force: true,
      now,
    });

    expect(await inspectionsInLastDay("p1", now)).toBe(2);
  });

  it("spends nothing on a URL outside the connected property", async () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    const foreign = "https://not-this-site.test/page";
    const result = await inspectAndRecord({
      projectId: "p1",
      urls: [foreign],
      now,
    });

    expect(result.offProperty).toEqual([foreign]);
    expect(inspectUrls).not.toHaveBeenCalled();
    expect(await inspectionsInLastDay("p1", now)).toBe(0);
  });

  it("does not forget spent inspections when the cache is cleared", async () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    inspectUrls.mockResolvedValueOnce(answer(URL_A, "PASS"));
    await inspectAndRecord({ projectId: "p1", urls: [URL_A], now });
    testDb.database.exec("DELETE FROM gsc_url_inspections");

    expect(await inspectionsInLastDay("p1", now)).toBe(1);
  });

  it("drops answers for a property the project no longer points at, but still counts them", async () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    inspectUrls.mockImplementationOnce(async () => {
      // The operator switches property while Google is answering.
      testDb.database.exec(
        "UPDATE gsc_connections SET site_url = 'sc-domain:other.com'",
      );
      return answer(URL_A, "PASS");
    });
    await inspectAndRecord({ projectId: "p1", urls: [URL_A], now });

    expect(inspection()).toBeUndefined();
    const spent = testDb.database
      .prepare(
        "SELECT count(*) AS n FROM gsc_inspection_attempts WHERE site_url = ?",
      )
      .get(SITE);
    expect(spent).toMatchObject({ n: 1 });
  });
});
