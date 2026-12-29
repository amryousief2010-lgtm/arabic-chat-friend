import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { canUseVoiceAssistant } from "@/config/voiceAssistant";
import { useAuth } from "@/hooks/useAuth";
import type { DevMemberRecord, DevSettings } from "@/lib/devAssistant/devAssistantTypes";

export function useDevAssistantMembership() {
  const { user, roles } = useAuth();
  const eligibleRole = canUseVoiceAssistant(roles);
  const [member, setMember] = useState<DevMemberRecord | null>(null);
  const [settings, setSettings] = useState<DevSettings | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user?.id || !eligibleRole) {
      setMember(null);
      setSettings(null);
      return;
    }
    setLoading(true);
    try {
      const [{ data: mem }, { data: setRow }] = await Promise.all([
        (supabase as any)
          .from("dev_assistant_members")
          .select("*")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .maybeSingle(),
        (supabase as any)
          .from("dev_assistant_settings")
          .select("*")
          .eq("id", 1)
          .maybeSingle(),
      ]);
      setMember(mem && roles?.includes(mem.role_key) ? (mem as DevMemberRecord) : null);
      setSettings((setRow as DevSettings) || null);
    } catch {
      setMember(null);
    } finally {
      setLoading(false);
    }
  }, [user?.id, eligibleRole, roles]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    isMember: Boolean(member?.is_active),
    canPublishProd: Boolean(member?.is_active && member.role_key === "general_manager" && member.can_publish_prod),
    canApproveRehearsal: Boolean(member?.is_active && member.can_approve_rehearsal),
    member,
    settings,
    loading,
    refresh,
  };
}
