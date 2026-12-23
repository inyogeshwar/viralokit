import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decryptToken, encryptToken } from "@/lib/security/encryption";
import { getMetaGraphVersion } from "@/lib/config";
import { sanitizeErrorMessage } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

function cleanPhone(raw: string): string {
  return String(raw || "").replace(/[^\d]/g, "").slice(0, 20);
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const contactPhone = cleanPhone(searchParams.get("phone") || "");

    const { data: account } = await supabase
      .from("whatsapp_accounts")
      .select("waba_id, phone_number_id, display_phone, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: messages } = await supabase
      .from("whatsapp_messages")
      .select("id, contact_phone, contact_name, direction, message_type, body, status, meta_message_id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(500);

    const allMsgs = messages || [];
    const threadMap = new Map<string, { phone: string; name: string; lastBody: string; lastAt: string; count: number }>();
    for (const m of allMsgs) {
      const existing = threadMap.get(m.contact_phone);
      threadMap.set(m.contact_phone, {
        phone: m.contact_phone,
        name: m.contact_name || existing?.name || `+${m.contact_phone}`,
        lastBody: m.body,
        lastAt: m.created_at,
        count: (existing?.count || 0) + 1,
      });
    }

    const contacts = Array.from(threadMap.values()).sort(
      (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime()
    );
    const activeMessages = contactPhone
      ? allMsgs.filter((m) => m.contact_phone === contactPhone)
      : [];

    return NextResponse.json({
      success: true,
      connected: Boolean(account?.phone_number_id),
      account: account || null,
      contacts,
      messages: activeMessages,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to load WhatsApp CRM data.") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const action = String(body.action || "");

    if (action === "connect") {
      const phoneNumberId = String(body.phoneNumberId || "").trim();
      const wabaId = String(body.wabaId || "").trim() || null;
      const accessToken = String(body.accessToken || "").trim();
      const displayPhone = String(body.displayPhone || "").trim() || null;

      if (!/^\d{5,}$/.test(phoneNumberId) || accessToken.length < 10) {
        return NextResponse.json(
          { error: "Provide a valid numeric Phone Number ID and WhatsApp Cloud API access token." },
          { status: 400 }
        );
      }

      const encrypted = encryptToken(accessToken);
      const { error } = await supabase
        .from("whatsapp_accounts")
        .upsert(
          {
            user_id: user.id,
            phone_number_id: phoneNumberId,
            waba_id: wabaId,
            display_phone: displayPhone,
            access_token_encrypted: encrypted,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );
      if (error) throw error;
      return NextResponse.json({ success: true, message: "WhatsApp Cloud API connected!" });
    }

    if (action === "disconnect") {
      await supabase.from("whatsapp_accounts").delete().eq("user_id", user.id);
      return NextResponse.json({ success: true });
    }

    if (action === "add_contact") {
      const phone = cleanPhone(body.phone || "");
      const name = String(body.name || "").trim().slice(0, 80) || `+${phone}`;
      if (phone.length < 8) {
        return NextResponse.json({ error: "Enter a valid phone number with country code (e.g. 919876543210)." }, { status: 400 });
      }
      const { error } = await supabase.from("whatsapp_messages").insert({
        user_id: user.id,
        contact_phone: phone,
        contact_name: name,
        direction: "inbound",
        message_type: "text",
        body: "Contact added to WhatsApp CRM.",
        status: "logged",
      });
      if (error) throw error;
      return NextResponse.json({ success: true, phone, name });
    }

    if (action === "send_text" || action === "send_template") {
      const to = cleanPhone(body.to || "");
      const contactName = String(body.contactName || "").trim().slice(0, 80) || `+${to}`;
      if (to.length < 8) {
        return NextResponse.json({ error: "Valid recipient phone number with country code is required." }, { status: 400 });
      }

      const { data: account } = await supabase
        .from("whatsapp_accounts")
        .select("phone_number_id, access_token_encrypted")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!account?.phone_number_id || !account?.access_token_encrypted) {
        return NextResponse.json(
          { error: "Connect your WhatsApp Cloud API Phone Number ID & Token first." },
          { status: 400 }
        );
      }

      const token = decryptToken(account.access_token_encrypted);
      const version = getMetaGraphVersion();

      let payload: Record<string, any>;
      let bodyText: string;

      if (action === "send_template") {
        const templateName = String(body.templateName || "").trim();
        const languageCode = String(body.languageCode || "en_US").trim();
        if (!templateName) {
          return NextResponse.json({ error: "Template name is required (e.g. hello_world)." }, { status: 400 });
        }
        payload = {
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: templateName,
            language: { code: languageCode },
          },
        };
        bodyText = `[Template: ${templateName} (${languageCode})]`;
      } else {
        const text = String(body.text || "").trim();
        if (!text) return NextResponse.json({ error: "Message text is required." }, { status: 400 });
        payload = {
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: text },
        };
        bodyText = text;
      }

      const metaRes = await fetch(`https://graph.facebook.com/${version}/${account.phone_number_id}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const metaJson = await metaRes.json();

      if (!metaRes.ok || metaJson?.error) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(metaJson?.error?.message || "WhatsApp API rejected the message.", "Failed to send WhatsApp message.") },
          { status: 400 }
        );
      }

      const metaMessageId = metaJson?.messages?.[0]?.id || null;
      await supabase.from("whatsapp_messages").insert({
        user_id: user.id,
        contact_phone: to,
        contact_name: contactName,
        direction: "outbound",
        message_type: action === "send_template" ? "template" : "text",
        body: bodyText,
        status: "sent",
        meta_message_id: metaMessageId,
      });

      return NextResponse.json({ success: true, metaMessageId });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "WhatsApp CRM operation failed.") },
      { status: 500 }
    );
  }
}
