import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { toInboxContract, type InboxSubmission } from "@/lib/inbox-contract";
import { leadEmail, leadName, LEAD_EMAIL_TOO_LONG, LEAD_NAME_REQUIRED } from "@/lib/lead-fields";
import { deliverLeadToInbox, leadToInbox } from "@/lib/lead-inbox";
import { postToInbox, type InboxResult } from "@/lib/inbox";

// The WitUS Inbox refuses a whole submission (400) when one top-level field breaks its ingest
// schema. These tests pin the guards added on 2026-12-09:
//   1. the name is trimmed before its required check, and the form's email rule is the Inbox's;
//   2. `toInboxContract` leaves out a blank name or a refusable email instead of sending it;
//   3. the visitor's IP address and user agent are not forwarded to the Inbox;
//   4. a refusal is logged with form type and status only, and the lead is not marked sent.

// The Inbox's schema, copied from witus-inbox app/api/ingest/route.ts (origin/main 2026-12-09).
const InboxIngest = z.object({
  form_type: z.string().min(1).max(120),
  submitter_email: z.string().email().max(255).optional(),
  submitter_name: z.string().min(1).max(255).optional(),
  priority: z.enum(["normal", "high"]).default("normal"),
  payload: z.record(z.string(), z.unknown()),
});

// The name rule before 2026-12-09 (app/actions.ts and components/LeadForm.tsx): no trim.
const oldLeadName = z.string().min(1).max(120);

const LEAD = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "sam@example.com",
  name: "Sam Rivera",
  experienceLevel: "intermediate",
  ip: "203.0.113.7",
  userAgent: "Mozilla/5.0 (TestAgent)",
  receivedAt: new Date("2026-12-09T12:00:00Z"),
  sentToInboxAt: null,
  ebookDeliveredAt: null,
};

function submission(overrides: Partial<InboxSubmission> = {}): InboxSubmission {
  return {
    form_type: "course-lead",
    submitter_email: "sam@example.com",
    submitter_name: "Sam Rivera",
    priority: "high",
    payload: { experience_level: "intermediate" },
    ...overrides,
  };
}

describe("lead name and email rules", () => {
  it("rejects a whitespace-only name that the old rule accepted", () => {
    expect(oldLeadName.safeParse("   ").success).toBe(true);
    const result = leadName.safeParse("   ");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(LEAD_NAME_REQUIRED);
    expect(leadName.parse("  Sam  ")).toBe("Sam");
  });

  it("refuses an email over 255 characters with a clear message", () => {
    const long = `${"a".repeat(250)}@example.com`;
    expect(leadEmail.safeParse(long).error?.issues[0]?.message).toBe(LEAD_EMAIL_TOO_LONG);
    expect(leadEmail.parse("  sam@example.com ")).toBe("sam@example.com");
  });
});

describe("toInboxContract", () => {
  it("omits a blank or whitespace-only name instead of sending it", () => {
    for (const blank of ["", "   ", "\t\n"]) {
      const shaped = toInboxContract(submission({ submitter_name: blank }));
      expect("submitter_name" in shaped).toBe(false);
      expect(InboxIngest.safeParse(shaped).success).toBe(true);
    }
  });

  it("trims and caps the name at 255 characters", () => {
    const shaped = toInboxContract(submission({ submitter_name: `  ${"n".repeat(300)}  ` }));
    expect(shaped.submitter_name).toHaveLength(255);
    expect(InboxIngest.safeParse(shaped).success).toBe(true);
  });

  it("omits an email the Inbox would refuse", () => {
    for (const bad of [`${"a".repeat(250)}@example.com`, "sam@example.c", "first&last@example.com", " "]) {
      const shaped = toInboxContract(submission({ submitter_email: bad }));
      expect("submitter_email" in shaped).toBe(false);
      expect(InboxIngest.safeParse(shaped).success).toBe(true);
    }
  });
});

describe("leadToInbox", () => {
  it("does not forward the visitor's IP address or user agent", () => {
    const input = leadToInbox(LEAD);
    const body = JSON.stringify(input);
    expect(body).not.toContain(LEAD.ip);
    expect(body).not.toContain(LEAD.userAgent);
    expect(Object.keys(input.payload)).not.toEqual(expect.arrayContaining(["ip"]));
    expect(Object.keys(input.payload)).not.toEqual(expect.arrayContaining(["user_agent"]));
  });
});

describe("postToInbox and deliverLeadToInbox", () => {
  beforeEach(() => {
    vi.stubEnv("INBOX_INGEST_URL", "https://inbox.example.test/api/ingest");
    vi.stubEnv("INBOX_INGEST_SECRET", "x".repeat(32));
    vi.stubEnv("INBOX_SOURCE_SLUG", "fdac");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("signs a shaped body: no blank name, no IP, and the Inbox schema accepts it", async () => {
    const fetchMock = vi.fn(async () => new Response('{"ok":true,"id":"abc"}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "log").mockImplementation(() => {});

    const result = await postToInbox({ ...leadToInbox(LEAD), submitterName: "   " });

    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    const sent = JSON.parse(String(init.body));
    expect("submitter_name" in sent).toBe(false);
    expect(JSON.stringify(sent)).not.toContain(LEAD.ip);
    expect(InboxIngest.safeParse(sent).success).toBe(true);
    expect(result).toMatchObject({ ok: true, id: "abc" });
  });

  it("logs a refusal with form type and status only, and does not mark the lead sent", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"ok":false}', { status: 400 })));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const markSent = vi.fn(async () => {});

    const result = await deliverLeadToInbox(LEAD, { markSent });

    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(markSent).not.toHaveBeenCalled();
    const logged = JSON.stringify(warnSpy.mock.calls);
    expect(logged).toContain("course-lead");
    expect(logged).toContain("400");
    expect(logged).not.toContain(LEAD.email);
    expect(logged).not.toContain(LEAD.name);
  });

  it("marks the lead sent when the Inbox answers ok with an id", async () => {
    const markSent = vi.fn(async () => {});
    const post = vi.fn(async (): Promise<InboxResult> => ({ ok: true, status: 200, id: "abc" }));
    await deliverLeadToInbox(LEAD, { markSent, post });
    expect(markSent).toHaveBeenCalledTimes(1);
  });
});
