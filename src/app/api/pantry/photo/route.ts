import { NextRequest, NextResponse } from "next/server";
import { db, tables } from "@/db";
import { claudeAvailable, structuredCall, type ImageInput } from "@/lib/claude";
import { PantryCommandSchema, type PantryCommand } from "@/lib/schemas";

const PHOTO_SYSTEM = `You look at a photo of the Devan family's pantry, fridge, or counter and report which grocery items are visibly IN STOCK.

Return a pantry update per item you can clearly see, each with state "have".

Rules:
- Match each visible item to the pantry catalog BY MEANING (e.g. a carton of yogurt → "Greek Yogurt", a bag of atta → "Whole Wheat Flour (Atta)"). Prefer matching over creating.
- ALWAYS set state to "have". A photo only proves what IS there — it can never prove something is missing, so NEVER mark anything "low" or "out", and never report an item just because you'd expect it to be there.
- Only read labels and shapes you can actually see. Do NOT guess at items hidden behind others or cut off at the edge. It's better to miss an item than to invent one.
- When a clearly-visible item isn't in the catalog, create a new_item: canonical snake_case pantry_key reusing catalog conventions, store indian_store for Indian groceries else whole_foods, category one of produce | dairy | pantry | frozen | bakery | meat | spices.
- Collapse duplicates: three yogurt cartons are still one "Greek Yogurt → have".
- In note, say briefly what you could see and call out anything you were unsure about (blurry, partly hidden). If the photo clearly isn't a pantry/fridge/food, return no updates and say so.`;

/** Strip an optional data: URL prefix and return raw base64 + media type. */
function parseImage(raw: string): ImageInput | null {
  const m = raw.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([\s\S]*)$/);
  if (m) return { mediaType: m[1] as ImageInput["mediaType"], data: m[2] };
  // Bare base64 — assume JPEG (what the client encodes to).
  if (/^[A-Za-z0-9+/=\s]+$/.test(raw) && raw.length > 100) {
    return { mediaType: "image/jpeg", data: raw.replace(/\s/g, "") };
  }
  return null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const image = parseImage(typeof body.image === "string" ? body.image : "");
  if (!image) {
    return NextResponse.json({ error: "No photo received." }, { status: 400 });
  }

  if (!claudeAvailable()) {
    return NextResponse.json({
      proposal: {
        updates: [],
        note: "Photo scanning needs the Claude API key — it's off in local mock mode. Use the dictation bar instead.",
      },
    });
  }

  const items = await db.select().from(tables.pantryItems);
  const catalog = items
    .map(
      (p) =>
        `${p.id} | ${p.name} | key:${p.pantryKey} | ${p.store} | ${p.category} | now:${p.state}`,
    )
    .join("\n");

  try {
    const proposal: PantryCommand = await structuredCall({
      system: PHOTO_SYSTEM,
      user: [
        `PANTRY CATALOG:`,
        catalog,
        ``,
        `Report every grocery item you can clearly see in this photo as "have".`,
      ].join("\n"),
      images: [image],
      schema: PantryCommandSchema,
    });

    // Badge new items so the review sheet flags what would be created.
    const enriched = proposal.updates.map((u) => ({
      ...u,
      badge: u.new_item ? `new pantry item: ${u.new_item.name}` : null,
    }));
    return NextResponse.json({ proposal: { ...proposal, updates: enriched } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "couldn't read the photo" },
      { status: 500 },
    );
  }
}
