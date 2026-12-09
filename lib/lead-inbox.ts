import type { Lead } from "@/db/schema";
import { postToInbox, type InboxPostInput, type InboxResult } from "./inbox";

type LeadForInbox = Pick<Lead, "email" | "name" | "experienceLevel" | "receivedAt">;

/**
 * The Inbox submission for one saved lead. The visitor's IP address and user agent stay in the
 * lead row (reCAPTCHA and abuse review read them there) and are NOT forwarded to the Inbox:
 * nothing in this repo's docs asks for them in triage, and every copy of them is one more place
 * they can leak from. Until 2026-12-09 both rode in `payload`.
 */
export function leadToInbox(lead: LeadForInbox): InboxPostInput {
  return {
    formType: "course-lead",
    submitterEmail: lead.email,
    submitterName: lead.name,
    priority: "high",
    payload: {
      experience_level: lead.experienceLevel,
      received_at: lead.receivedAt,
      intent: "notify-on-enrollment",
    },
  };
}

/**
 * Send one saved lead to the WitUS Inbox and keep the lead row honest about it: `markSent()`
 * stamps `lead.sent_to_inbox_at` only when the Inbox answered ok with an id. A refusal is
 * logged by postToInbox with form type and HTTP status only, and the row stays NULL so it can
 * be listed (`SELECT id, received_at FROM lead WHERE sent_to_inbox_at IS NULL`). A repeat
 * submission from the same email clears the marker first (upsertLead), so the row describes the
 * latest send, not the first one. A 4xx is
 * permanent (the same body gets the same answer), so nothing retries it.
 *
 * Runs inside `after()` in app/actions.ts. Never throws: postToInbox catches network errors and
 * markSentToInbox catches database errors.
 */
export async function deliverLeadToInbox(
  lead: LeadForInbox,
  deps: { markSent: () => Promise<unknown>; post?: (input: InboxPostInput) => Promise<InboxResult> },
): Promise<InboxResult> {
  const post = deps.post ?? postToInbox;
  const result = await post(leadToInbox(lead));
  if (result.ok && result.id) await deps.markSent();
  return result;
}
