import { describe, expect, it, vi } from "vitest";

// A repeat submission from the same email updates the lead row and is sent to the Inbox again.
// The row's sent_to_inbox_at must describe THAT send: the upsert clears it, and
// markSentToInbox stamps it again only when the Inbox has the lead. Before 2026-12-09 the
// upsert kept the first send's timestamp, so a refused resubmission looked delivered and never
// showed up in `WHERE sent_to_inbox_at IS NULL`.

const h = vi.hoisted(() => ({ conflictSet: undefined as Record<string, unknown> | undefined }));

vi.mock("@/lib/db", () => ({
  getDb: () => ({
    insert: () => ({
      values: () => ({
        onConflictDoUpdate: (config: { set: Record<string, unknown> }) => {
          h.conflictSet = config.set;
          return { returning: async () => [{ id: "lead-1" }] };
        },
      }),
    }),
  }),
}));

describe("upsertLead", () => {
  it("clears sent_to_inbox_at when an existing lead submits again", async () => {
    const { upsertLead } = await import("@/lib/db-safe");

    await upsertLead({ email: "sam@example.com", name: "Sam Rivera", experienceLevel: "beginner" });

    expect(h.conflictSet).toBeDefined();
    expect(h.conflictSet).toHaveProperty("sentToInboxAt", null);
  });
});
