import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { downloadLog, lead, type Lead, type NewDownloadLog, type NewLead } from "@/db/schema";

export async function upsertLead(input: NewLead): Promise<Lead> {
  try {
    const db = getDb();
    const [row] = await db
      .insert(lead)
      .values(input)
      .onConflictDoUpdate({
        target: lead.email,
        set: {
          name: input.name,
          experienceLevel: input.experienceLevel,
          ip: input.ip ?? null,
          userAgent: input.userAgent ?? null,
          // A repeat submission is a new send to the Inbox. Clear the marker so the row says
          // "sent" only once THIS submission is delivered (markSentToInbox stamps it again);
          // otherwise a refused resubmission would hide behind the first send's timestamp.
          sentToInboxAt: null,
        },
      })
      .returning();
    return row;
  } catch (err) {
    console.error("[db-safe] upsertLead failed", scrubError(err));
    throw new Error("Could not save your submission. Please try again.");
  }
}

export async function markEbookDelivered(leadId: string): Promise<void> {
  try {
    const db = getDb();
    await db.update(lead).set({ ebookDeliveredAt: new Date() }).where(eq(lead.id, leadId));
  } catch (err) {
    console.error("[db-safe] markEbookDelivered failed", scrubError(err));
  }
}

export async function markSentToInbox(leadId: string): Promise<void> {
  try {
    const db = getDb();
    await db.update(lead).set({ sentToInboxAt: new Date() }).where(eq(lead.id, leadId));
  } catch (err) {
    console.error("[db-safe] markSentToInbox failed", scrubError(err));
  }
}

export async function logDownload(input: NewDownloadLog): Promise<void> {
  try {
    const db = getDb();
    await db.insert(downloadLog).values(input);
  } catch (err) {
    console.error("[db-safe] logDownload failed", scrubError(err));
  }
}

function scrubError(err: unknown): { name?: string; code?: string } {
  if (err && typeof err === "object") {
    const name = "name" in err && typeof err.name === "string" ? err.name : undefined;
    const code = "code" in err && typeof err.code === "string" ? err.code : undefined;
    return { name, code };
  }
  return {};
}
