"use client";

import { useEffect } from "react";
import { markConversationRead } from "@/app/actions/messaging";

export function MarkConversationRead({ conversationId }: { conversationId: number }) {
  useEffect(() => {
    void markConversationRead(conversationId);
  }, [conversationId]);

  return null;
}
