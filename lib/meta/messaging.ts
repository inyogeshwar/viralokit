import { getMetaGraphUrl } from "@/lib/config";

interface GraphRequestOptions {
  endpoint: string;
  method?: "GET" | "POST" | "DELETE";
  data?: any;
  isJson?: boolean;
  accessToken: string;
}

export async function graphRequest({
  endpoint,
  method = "GET",
  data = null,
  isJson = false,
  accessToken,
}: GraphRequestOptions): Promise<any> {
  const urlObj = new URL(getMetaGraphUrl(endpoint, accessToken));
  urlObj.searchParams.set("access_token", accessToken);

  const headers: Record<string, string> = {};
  let body: any = undefined;

  if ((method === "POST" || method === "DELETE") && data) {
    if (isJson) {
      body = JSON.stringify(data);
      headers["Content-Type"] = "application/json";
    } else {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined && value !== null) {
          params.append(key, typeof value === "object" ? JSON.stringify(value) : String(value));
        }
      }
      body = params.toString();
      headers["Content-Type"] = "application/x-www-form-urlencoded";
    }
  }

  const res = await fetch(urlObj.toString(), {
    method,
    headers,
    body,
  });

  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON response from Meta API (${res.status}): ${text}`);
  }

  if (!res.ok || json.error) {
    const err = json.error || {};
    throw new Error(err.message || `Meta API Error (${res.status}): ${text}`);
  }

  return json;
}

export interface SendDmOptions {
  recipientId: string;
  messageText?: string;
  attachmentType?: "audio" | "file" | "image" | "video";
  attachmentUrl?: string;
  attachmentId?: string;
  replyToMessageId?: string;
  pageId: string;
  accessToken: string;
}

/**
 * Send an Instagram Direct Message (Text, Voice Note M4A/WAV, PDF, Image, Quoted Reply)
 */
export async function sendInstagramDM({
  recipientId,
  messageText,
  attachmentType,
  attachmentUrl,
  attachmentId,
  replyToMessageId,
  pageId,
  accessToken,
}: SendDmOptions) {
  const sendPayload = (messageObj: any) => {
    const payload: any = {
      recipient: { id: recipientId },
      message: messageObj,
    };
    if (replyToMessageId) {
      payload.reply_to = { mid: replyToMessageId };
    }
    return graphRequest({
      endpoint: `/${pageId}/messages`,
      method: "POST",
      data: payload,
      isJson: true,
      accessToken,
    });
  };

  let attachmentObj: any = null;
  if (attachmentType) {
    if (attachmentId) {
      attachmentObj = {
        type: attachmentType,
        payload: { attachment_id: attachmentId },
      };
    } else if (attachmentUrl) {
      attachmentObj = {
        type: attachmentType,
        payload: {
          url: attachmentUrl,
          is_reusable: true,
        },
      };
    }
  }

  // Meta Messaging API forbids combining `text` and `attachment` in one message object
  if (messageText && attachmentObj) {
    const textResult = await sendPayload({ text: messageText });
    const attachmentResult = await sendPayload({ attachment: attachmentObj });
    return { textResult, attachmentResult };
  }

  if (attachmentObj) {
    return sendPayload({ attachment: attachmentObj });
  }

  return sendPayload({ text: messageText || "" });
}

/**
 * Send a Private Reply DM directly to an Instagram Commenter
 */
export async function sendInstagramPrivateReply({
  commentId,
  messageText,
  pageId,
  accessToken,
}: {
  commentId: string;
  messageText: string;
  pageId: string;
  accessToken: string;
}) {
  const payload = {
    recipient: { comment_id: commentId },
    message: { text: messageText },
  };

  return graphRequest({
    endpoint: `/${pageId}/messages`,
    method: "POST",
    data: payload,
    isJson: true,
    accessToken,
  });
}

/**
 * Double-Tap Emoji Reaction (❤️, 🔥, 👍, unreact)
 */
export async function reactToMessage({
  recipientId,
  messageId,
  reaction = "❤️",
  action = "react",
  pageId,
  accessToken,
}: {
  recipientId: string;
  messageId: string;
  reaction?: string;
  action?: "react" | "unreact";
  pageId: string;
  accessToken: string;
}) {
  const reactionPayload: any = { message_id: messageId };
  if (action === "react") {
    reactionPayload.reaction = reaction;
  }

  const payload = {
    recipient: { id: recipientId },
    sender_action: action,
    payload: reactionPayload,
  };

  return graphRequest({
    endpoint: `/${pageId}/messages`,
    method: "POST",
    data: payload,
    isJson: true,
    accessToken,
  });
}

/**
 * Trigger typing_on, typing_off, or mark_seen sender action
 */
export async function sendSenderAction({
  recipientId,
  action,
  pageId,
  accessToken,
}: {
  recipientId: string;
  action: "typing_on" | "typing_off" | "mark_seen";
  pageId: string;
  accessToken: string;
}) {
  return graphRequest({
    endpoint: `/${pageId}/messages`,
    method: "POST",
    data: {
      recipient: { id: recipientId },
      sender_action: action,
    },
    isJson: true,
    accessToken,
  });
}

/**
 * Send interactive Quick Reply buttons
 */
export async function sendQuickReplies({
  recipientId,
  messageText,
  quickReplies,
  pageId,
  accessToken,
}: {
  recipientId: string;
  messageText: string;
  quickReplies: Array<{ title: string; payload: string }>;
  pageId: string;
  accessToken: string;
}) {
  const payload = {
    recipient: { id: recipientId },
    message: {
      text: messageText,
      quick_replies: quickReplies.map((q) => ({
        content_type: "text",
        title: q.title,
        payload: q.payload,
      })),
    },
  };

  return graphRequest({
    endpoint: `/${pageId}/messages`,
    method: "POST",
    data: payload,
    isJson: true,
    accessToken,
  });
}

/**
 * Upload reusable media attachment to get an attachment_id
 */
export async function uploadReusableAttachment({
  url,
  attachmentType,
  pageId,
  accessToken,
}: {
  url: string;
  attachmentType: "audio" | "file" | "image" | "video";
  pageId: string;
  accessToken: string;
}) {
  const payload = {
    platform: "instagram",
    message: {
      attachment: {
        type: attachmentType,
        payload: {
          is_reusable: true,
          url,
        },
      },
    },
  };

  return graphRequest({
    endpoint: `/${pageId}/message_attachments`,
    method: "POST",
    data: payload,
    isJson: true,
    accessToken,
  });
}

/**
 * Fetch direct message conversation threads
 */
export async function getConversations({
  limit = 10,
  pageId,
  accessToken,
}: {
  limit?: number;
  pageId: string;
  accessToken: string;
}) {
  const res = await graphRequest({
    endpoint: `/${pageId}/conversations?platform=instagram&fields=id,updated_time,unread_count,participants&limit=${limit}`,
    accessToken,
  });
  return res.data || [];
}

/**
 * Fetch Instagram Messaging User Profile (name, username, profile_pic) by IGSID
 */
export async function getDmUserProfile({
  userId,
  accessToken,
}: {
  userId: string;
  accessToken: string;
}): Promise<{ id: string; name?: string; username?: string; profile_pic?: string } | null> {
  try {
    const res = await graphRequest({
      endpoint: `/${userId}?fields=id,name,username,profile_pic`,
      accessToken,
    });
    return res?.id ? res : null;
  } catch {
    return null;
  }
}

/**
 * Fetch messages inside a conversation thread
 */
export async function getConversationMessages({
  conversationId,
  limit = 15,
  accessToken,
}: {
  conversationId: string;
  limit?: number;
  accessToken: string;
}) {
  try {
    const res = await graphRequest({
      endpoint: `/${conversationId}/messages?fields=id,message,created_time,from,attachments{id,mime_type,name,size,file_url,image_data,video_data},story,shares,sticker&limit=${limit}`,
      accessToken,
    });
    return res.data || [];
  } catch {
    const fallback = await graphRequest({
      endpoint: `/${conversationId}/messages?fields=id,message,created_time,from,attachments{id,mime_type,name,size,file_url,image_data,video_data}&limit=${limit}`,
      accessToken,
    });
    return fallback.data || [];
  }
}

/**
 * Generate an ig.me short link with optional referral payload
 */
export function generateIgMeLink(username: string, refPayload?: string): string {
  let link = `https://ig.me/m/${username}`;
  if (refPayload) {
    link += `?ref=${encodeURIComponent(refPayload)}`;
  }
  return link;
}

/**
 * Send an Instagram Button Template DM with up to 3 CTA link buttons.
 */
export async function sendButtonTemplate({
  recipientId,
  commentId,
  text,
  buttons,
  pageId,
  accessToken,
}: {
  recipientId?: string;
  commentId?: string;
  text: string;
  buttons: Array<{ title: string; url?: string; payload?: string; type?: "web_url" | "postback" }>;
  pageId: string;
  accessToken: string;
}) {
  const formattedButtons = buttons.slice(0, 3).map((b) =>
    b.type === "postback" || (!b.url && b.payload)
      ? { type: "postback", title: b.title.slice(0, 20), payload: b.payload || b.title }
      : { type: "web_url", title: b.title.slice(0, 20), url: b.url }
  );

  const recipient = commentId ? { comment_id: commentId } : { id: recipientId };
  return graphRequest({
    endpoint: `/${pageId}/messages`,
    method: "POST",
    data: {
      recipient,
      message: {
        attachment: {
          type: "template",
          payload: {
            template_type: "button",
            text: text.slice(0, 640),
            buttons: formattedButtons,
          },
        },
      },
    },
    isJson: true,
    accessToken,
  });
}

/**
 * Send an Instagram Generic Template card or horizontal carousel (up to 10 elements, 3 buttons each).
 */
export async function sendGenericTemplate({
  recipientId,
  commentId,
  elements,
  pageId,
  accessToken,
}: {
  recipientId?: string;
  commentId?: string;
  elements: Array<{
    title: string;
    subtitle?: string;
    imageUrl?: string;
    defaultActionUrl?: string;
    buttons?: Array<{ title: string; url?: string; payload?: string; type?: "web_url" | "postback" }>;
  }>;
  pageId: string;
  accessToken: string;
}) {
  const formattedElements = elements.slice(0, 10).map((el) => {
    const formattedButtons = (el.buttons || []).slice(0, 3).map((b) =>
      b.type === "postback" || (!b.url && b.payload)
        ? { type: "postback", title: b.title.slice(0, 20), payload: b.payload || b.title }
        : { type: "web_url", title: b.title.slice(0, 20), url: b.url }
    );

    const card: Record<string, any> = {
      title: el.title.slice(0, 80),
    };
    if (el.subtitle) card.subtitle = el.subtitle.slice(0, 80);
    if (el.imageUrl) card.image_url = el.imageUrl;
    if (el.defaultActionUrl) {
      card.default_action = { type: "web_url", url: el.defaultActionUrl };
    }
    if (formattedButtons.length > 0) card.buttons = formattedButtons;
    return card;
  });

  const recipient = commentId ? { comment_id: commentId } : { id: recipientId };
  return graphRequest({
    endpoint: `/${pageId}/messages`,
    method: "POST",
    data: {
      recipient,
      message: {
        attachment: {
          type: "template",
          payload: {
            template_type: "generic",
            elements: formattedElements,
          },
        },
      },
    },
    isJson: true,
    accessToken,
  });
}

/**
 * Manage Instagram DM Ice Breakers (tap-to-send FAQ starters on empty chat screens).
 */
export async function manageIceBreakers({
  action,
  iceBreakers,
  pageId,
  accessToken,
}: {
  action: "get" | "set" | "delete";
  iceBreakers?: Array<{ question: string; payload: string }>;
  pageId: string;
  accessToken: string;
}) {
  if (action === "get") {
    return graphRequest({
      endpoint: `/${pageId}/messenger_profile?platform=instagram&fields=ice_breakers`,
      method: "GET",
      accessToken,
    });
  }
  if (action === "delete") {
    return graphRequest({
      endpoint: `/${pageId}/messenger_profile`,
      method: "DELETE",
      data: { platform: "instagram", fields: ["ice_breakers"] },
      isJson: true,
      accessToken,
    });
  }
  return graphRequest({
    endpoint: `/${pageId}/messenger_profile`,
    method: "POST",
    data: {
      platform: "instagram",
      ice_breakers: (iceBreakers || []).slice(0, 4).map((ib) => ({
        question: ib.question.slice(0, 80),
        payload: ib.payload.slice(0, 1000),
      })),
    },
    isJson: true,
    accessToken,
  });
}

/**
 * Manage Instagram Persistent DM Menu (always-available drawer menu inside IG DMs).
 */
export async function managePersistentMenu({
  action,
  menuItems,
  pageId,
  accessToken,
}: {
  action: "get" | "set" | "delete";
  menuItems?: Array<{ title: string; type: "web_url" | "postback"; url?: string; payload?: string }>;
  pageId: string;
  accessToken: string;
}) {
  if (action === "get") {
    return graphRequest({
      endpoint: `/${pageId}/messenger_profile?platform=instagram&fields=persistent_menu`,
      method: "GET",
      accessToken,
    });
  }
  if (action === "delete") {
    return graphRequest({
      endpoint: `/${pageId}/messenger_profile`,
      method: "DELETE",
      data: { platform: "instagram", fields: ["persistent_menu"] },
      isJson: true,
      accessToken,
    });
  }
  return graphRequest({
    endpoint: `/${pageId}/messenger_profile`,
    method: "POST",
    data: {
      platform: "instagram",
      persistent_menu: [
        {
          locale: "default",
          composer_input_disabled: false,
          call_to_actions: (menuItems || []).slice(0, 5).map((item) =>
            item.type === "web_url" && item.url
              ? { type: "web_url", title: item.title.slice(0, 30), url: item.url }
              : { type: "postback", title: item.title.slice(0, 30), payload: item.payload || item.title }
          ),
        },
      ],
    },
    isJson: true,
    accessToken,
  });
}
