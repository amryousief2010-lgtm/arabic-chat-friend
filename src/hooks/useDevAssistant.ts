import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { pickRecorderMime } from "@/config/voiceAssistant";
import {
  prepareSpeechText,
  splitSpeechChunks,
} from "../../supabase/functions/_shared/dev-assistant-core.ts";
import type {
  DevApproval,
  DevApprovalScope,
  DevMemberRecord,
  DevMessage,
  DevProposal,
  DevRequest,
  DevSettings,
  PageContextSnapshot,
} from "@/lib/devAssistant/devAssistantTypes";

const AUTOPLAY_STORAGE_KEY = "coceg_dev_assistant_autoplay";
const HANDSFREE_STORAGE_KEY = "coceg_dev_assistant_handsfree";

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === "1" || raw === "true";
  } catch {
    return fallback;
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذر قراءة الملف الصوتي"));
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.split(",").pop() || "" : result);
    };
    reader.readAsDataURL(blob);
  });
}

export interface PendingScreenshot {
  base64: string;
  mime_type: string;
  name: string;
  previewUrl: string;
}

export function useDevAssistant(currentMember: DevMemberRecord | null) {
  const [members, setMembers] = useState<DevMemberRecord[]>([]);
  const [settings, setSettings] = useState<DevSettings | null>(null);
  const [requests, setRequests] = useState<DevRequest[]>([]);
  const [messages, setMessages] = useState<DevMessage[]>([]);
  const [proposals, setProposals] = useState<DevProposal[]>([]);
  const [approvals, setApprovals] = useState<DevApproval[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice settings: autoPlay ON by default, handsFree optional
  const [autoPlay, setAutoPlayState] = useState<boolean>(() => readBoolPref(AUTOPLAY_STORAGE_KEY, true));
  const [handsFree, setHandsFreeState] = useState<boolean>(() => readBoolPref(HANDSFREE_STORAGE_KEY, false));

  // TTS playback state (chunked, zero truncation)
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [speakingProgress, setSpeakingProgress] = useState<{ index: number; total: number } | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const speakAbortRef = useRef(0);
  const autoPlayedIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recStartRef = useRef<number>(0);

  // Saved member audio playback
  const [playingSavedAudioId, setPlayingSavedAudioId] = useState<string | null>(null);

  // Screenshot capture
  const [capturingShot, setCapturingShot] = useState(false);
  const [pendingScreenshot, setPendingScreenshot] = useState<PendingScreenshot | null>(null);

  const setAutoPlay = useCallback((v: boolean) => {
    setAutoPlayState(v);
    try { localStorage.setItem(AUTOPLAY_STORAGE_KEY, v ? "1" : "0"); } catch { /* ignore */ }
  }, []);

  const setHandsFree = useCallback((v: boolean) => {
    setHandsFreeState(v);
    try { localStorage.setItem(HANDSFREE_STORAGE_KEY, v ? "1" : "0"); } catch { /* ignore */ }
  }, []);

  const invokeDev = useCallback(async (payload: Record<string, unknown>) => {
    const { data, error: fnErr } = await supabase.functions.invoke("dev-assistant", { body: payload });
    if (fnErr) {
      throw new Error(fnErr.message || "تعذر الاتصال بخدمة وضع التطوير.");
    }
    if (data?.error) {
      throw new Error(String(data.error));
    }
    return data;
  }, []);

  // Load all permanent history & active data (all 3 members see all threads)
  const loadAll = useCallback(async () => {
    if (!currentMember) return;
    setLoading(true);
    setError(null);
    try {
      const sb = supabase as any;
      const [memRes, setRes, reqRes, msgRes, propRes, appRes] = await Promise.all([
        sb.from("dev_assistant_members").select("*").order("display_name"),
        sb.from("dev_assistant_settings").select("*").eq("id", 1).maybeSingle(),
        sb.from("dev_requests").select("*").order("last_activity_at", { ascending: false }),
        sb.from("dev_messages").select("*").order("created_at", { ascending: true }),
        sb.from("dev_proposals").select("*").order("version", { ascending: false }),
        sb.from("dev_approvals").select("*").order("created_at", { ascending: false }),
      ]);
      if (memRes.data) setMembers(memRes.data);
      if (setRes.data) setSettings(setRes.data);
      if (reqRes.data) {
        setRequests(reqRes.data);
        setSelectedRequestId((prev) => prev || reqRes.data[0]?.id || null);
      }
      if (msgRes.data) {
        setMessages(msgRes.data);
        if (!initialLoadDoneRef.current) {
          for (const m of msgRes.data) autoPlayedIdsRef.current.add(m.id);
          initialLoadDoneRef.current = true;
        }
      }
      if (propRes.data) setProposals(propRes.data);
      if (appRes.data) setApprovals(appRes.data);
    } catch (e) {
      setError((e as Error)?.message || "تعذر تحميل محادثات التطوير.");
    } finally {
      setLoading(false);
    }
  }, [currentMember]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Stop any playing audio
  const stopSpeaking = useCallback(() => {
    speakAbortRef.current += 1;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = "";
      audioElRef.current = null;
    }
    setSpeakingMessageId(null);
    setSpeakingProgress(null);
    setPlayingSavedAudioId(null);
  }, []);

  // Forward ref for hands-free auto-reopen mic callback
  const startRecordingRef = useRef<(() => Promise<void>) | null>(null);

  /** نطق الرد بالكامل بصوت ياسمين (ElevenLabs eleven-v4) بدون أي قص — يقسم النص الطويل لمقاطع ويشغلها بالتتابع. */
  const speakMessage = useCallback(
    async (messageId: string, rawText: string, prePreparedSpeech?: string | null) => {
      const speech = (prePreparedSpeech || "").trim() || prepareSpeechText(rawText);
      const chunks = splitSpeechChunks(speech, 350);
      if (chunks.length === 0) return;

      stopSpeaking();
      const token = ++speakAbortRef.current;
      setSpeakingMessageId(messageId);
      setSpeakingProgress({ index: 0, total: chunks.length });

      const fetchChunk = (chunkText: string) =>
        invokeDev({ action: "speak", text: chunkText, pre_prepared: true });

      try {
        let nextPromise: Promise<any> | null = fetchChunk(chunks[0]);

        for (let i = 0; i < chunks.length; i++) {
          if (speakAbortRef.current !== token) return;
          setSpeakingProgress({ index: i + 1, total: chunks.length });

          const currentRes = await nextPromise;
          if (speakAbortRef.current !== token) return;

          // Prefetch next chunk while current chunk plays
          if (i + 1 < chunks.length) {
            nextPromise = fetchChunk(chunks[i + 1]);
          } else {
            nextPromise = null;
          }

          const b64 = String(currentRes?.audio_base64 || "");
          if (!b64) continue;

          await new Promise<void>((resolve) => {
            const audio = new Audio(`data:${currentRes?.audio_mime || "audio/mpeg"};base64,${b64}`);
            audioElRef.current = audio;
            const done = () => {
              audio.onended = null;
              audio.onerror = null;
              resolve();
            };
            audio.onended = done;
            audio.onerror = done;
            audio.play().catch(done);
          });
        }

        if (speakAbortRef.current === token) {
          setSpeakingMessageId(null);
          setSpeakingProgress(null);
          // Hands-free mode: reopen mic automatically for a follow-up after bot finishes speaking
          if (handsFree && startRecordingRef.current) {
            setTimeout(() => {
              if (speakAbortRef.current === token && startRecordingRef.current) {
                startRecordingRef.current().catch(() => {});
              }
            }, 350);
          }
        }
      } catch (e) {
        if (speakAbortRef.current === token) {
          setSpeakingMessageId(null);
          setSpeakingProgress(null);
          console.warn("Dev TTS playback error:", e);
        }
      }
    },
    [handsFree, invokeDev, stopSpeaking],
  );

  // Play original saved member voice recording from private bucket
  const playSavedVoiceMessage = useCallback(
    async (msg: DevMessage) => {
      if (!msg.audio_path) return;
      stopSpeaking();
      const token = ++speakAbortRef.current;
      setPlayingSavedAudioId(msg.id);
      try {
        const res = await invokeDev({ action: "get_signed_url", path: msg.audio_path });
        if (speakAbortRef.current !== token || !res?.signed_url) return;
        await new Promise<void>((resolve) => {
          const audio = new Audio(res.signed_url);
          audioElRef.current = audio;
          const done = () => {
            audio.onended = null;
            audio.onerror = null;
            resolve();
          };
          audio.onended = done;
          audio.onerror = done;
          audio.play().catch(done);
        });
      } catch (e) {
        setError((e as Error)?.message || "تعذر تشغيل التسجيل الصوتي.");
      } finally {
        if (speakAbortRef.current === token) setPlayingSavedAudioId(null);
      }
    },
    [invokeDev, stopSpeaking],
  );

  // Realtime subscriptions on dev_requests, dev_messages, dev_proposals
  useEffect(() => {
    if (!currentMember) return;
    const channel = supabase
      .channel("dev-assistant-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dev_requests" },
        (payload) => {
          const row = payload.new as DevRequest | undefined;
          if (!row?.id) return;
          setRequests((prev) => {
            const exists = prev.some((r) => r.id === row.id);
            const next = exists ? prev.map((r) => (r.id === row.id ? row : r)) : [row, ...prev];
            return [...next].sort((a, b) => Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at));
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dev_messages" },
        (payload) => {
          const row = payload.new as DevMessage | undefined;
          if (!row?.id) return;
          setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));

          // Auto-play every new bot reply, stage update, or proposal summary when autoPlay is ON
          const shouldAutoSpeak =
            autoPlay &&
            row.sender_type === "bot" &&
            !autoPlayedIdsRef.current.has(row.id) &&
            (row.message_kind === "text" || row.message_kind === "stage" || row.message_kind === "proposal");
          if (shouldAutoSpeak) {
            autoPlayedIdsRef.current.add(row.id);
            speakMessage(row.id, row.content, row.speech_text);
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dev_proposals" },
        (payload) => {
          const row = payload.new as DevProposal | undefined;
          if (!row?.id) return;
          setProposals((prev) => {
            const exists = prev.some((p) => p.id === row.id);
            return exists ? prev.map((p) => (p.id === row.id ? row : p)) : [row, ...prev];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentMember, autoPlay, speakMessage]);

  // Cleanup audio & mic on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stopSpeaking]);

  // Screenshot capture via html2canvas
  const captureScreenshot = useCallback(async () => {
    setCapturingShot(true);
    setError(null);
    try {
      const mod = await import("html2canvas");
      const html2canvas = mod.default;
      const canvas = await html2canvas(document.body, {
        useCORS: true,
        scale: Math.min(window.devicePixelRatio || 1, 1.5),
        ignoreElements: (el) => el.getAttribute("data-testid") === "voice-fab-root",
      });
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      const base64 = dataUrl.split(",").pop() || "";
      setPendingScreenshot({
        base64,
        mime_type: "image/jpeg",
        name: `screenshot-${Date.now()}.jpg`,
        previewUrl: dataUrl,
      });
    } catch (e) {
      setError((e as Error)?.message || "تعذر التقاط لقطة الشاشة.");
    } finally {
      setCapturingShot(false);
    }
  }, []);

  const createRequest = useCallback(
    async (opts: {
      text?: string;
      audio_base64?: string;
      audio_mime?: string;
      audio_seconds?: number;
      context?: PageContextSnapshot;
    }) => {
      setBusy(true);
      setError(null);
      try {
        const res = await invokeDev({
          action: "create_request",
          text: opts.text,
          audio_base64: opts.audio_base64,
          audio_mime: opts.audio_mime,
          audio_seconds: opts.audio_seconds,
          context: opts.context,
          screenshot: pendingScreenshot
            ? {
                base64: pendingScreenshot.base64,
                mime_type: pendingScreenshot.mime_type,
                name: pendingScreenshot.name,
              }
            : undefined,
        });
        setPendingScreenshot(null);
        if (res?.request?.id) {
          setRequests((prev) => [res.request, ...prev.filter((r) => r.id !== res.request.id)]);
          setSelectedRequestId(res.request.id);
        }
        if (res?.message?.id) {
          setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
        }
        return res;
      } catch (e) {
        setError((e as Error)?.message || "تعذر إرسال طلب التطوير.");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [invokeDev, pendingScreenshot],
  );

  const addMessage = useCallback(
    async (
      requestId: string,
      opts: { text?: string; audio_base64?: string; audio_mime?: string; audio_seconds?: number },
    ) => {
      setBusy(true);
      setError(null);
      try {
        const res = await invokeDev({
          action: "add_message",
          request_id: requestId,
          text: opts.text,
          audio_base64: opts.audio_base64,
          audio_mime: opts.audio_mime,
          audio_seconds: opts.audio_seconds,
          screenshot: pendingScreenshot
            ? {
                base64: pendingScreenshot.base64,
                mime_type: pendingScreenshot.mime_type,
                name: pendingScreenshot.name,
              }
            : undefined,
        });
        setPendingScreenshot(null);
        if (res?.message?.id) {
          setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
        }
        if (res?.request?.id) {
          setRequests((prev) => prev.map((r) => (r.id === res.request.id ? res.request : r)));
        }
        return res;
      } catch (e) {
        setError((e as Error)?.message || "تعذر إرسال الرسالة.");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [invokeDev, pendingScreenshot],
  );

  // Voice recording controls (starts mic; stopAndSend uploads audio + transcribes)
  const startRecording = useCallback(async () => {
    if (recording) return;
    stopSpeaking();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recStreamRef.current = stream;
      const mime = pickRecorderMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      recorderRef.current = recorder;
      recStartRef.current = Date.now();
      setRecordingSeconds(0);
      setRecording(true);
      recorder.start(250);
      recTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - recStartRef.current) / 1000));
      }, 500);
    } catch {
      setError("تعذر فتح الميكروفون. تأكد من السماح بالمايك للمتصفح.");
    }
  }, [recording, stopSpeaking]);

  useEffect(() => {
    startRecordingRef.current = startRecording;
  }, [startRecording]);

  const stopRecordingAndSend = useCallback(
    async (targetRequestId: string | null, context: PageContextSnapshot) => {
      const recorder = recorderRef.current;
      if (!recorder) return;
      if (recTimerRef.current) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      const elapsedSec = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
      const blob = await new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(recChunksRef.current, { type: recorder.mimeType || "audio/webm" }));
        };
        recorder.stop();
      });
      recStreamRef.current?.getTracks().forEach((t) => t.stop());
      recStreamRef.current = null;
      recorderRef.current = null;
      setRecording(false);
      setRecordingSeconds(0);

      if (blob.size < 200) {
        setError("التسجيل قصير جداً، جرّب تاني.");
        return;
      }
      const audio_base64 = await blobToBase64(blob);
      const audio_mime = blob.type || "audio/webm";
      if (targetRequestId) {
        await addMessage(targetRequestId, { audio_base64, audio_mime, audio_seconds: elapsedSec });
      } else {
        await createRequest({ audio_base64, audio_mime, audio_seconds: elapsedSec, context });
      }
    },
    [addMessage, createRequest],
  );

  const cancelRecording = useCallback(() => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    recStreamRef.current?.getTracks().forEach((t) => t.stop());
    recStreamRef.current = null;
    recorderRef.current = null;
    recChunksRef.current = [];
    setRecording(false);
    setRecordingSeconds(0);
  }, []);

  const approveProposal = useCallback(
    async (proposal: DevProposal, scope: DevApprovalScope, note?: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await invokeDev({
          action: "approve",
          request_id: proposal.request_id,
          proposal_id: proposal.id,
          proposal_version: proposal.version,
          commit_sha: proposal.commit_sha,
          scope,
          note,
        });
        if (res?.approval) setApprovals((prev) => [res.approval, ...prev]);
        return res;
      } catch (e) {
        setError((e as Error)?.message || "تعذر تسجيل الموافقة.");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [invokeDev],
  );

  const rejectOrReviseProposal = useCallback(
    async (proposal: DevProposal, decision: "rejected" | "revision_requested", note?: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await invokeDev({
          action: decision === "revision_requested" ? "request_revision" : "reject",
          request_id: proposal.request_id,
          proposal_id: proposal.id,
          proposal_version: proposal.version,
          commit_sha: proposal.commit_sha,
          decision,
          note,
        });
        if (res?.approval) setApprovals((prev) => [res.approval, ...prev]);
        return res;
      } catch (e) {
        setError((e as Error)?.message || "تعذر تسجيل القرار.");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [invokeDev],
  );

  const cancelOrArchiveRequest = useCallback(
    async (requestId: string, action: "cancel" | "archive", note?: string) => {
      setBusy(true);
      setError(null);
      try {
        return await invokeDev({ action, request_id: requestId, note });
      } catch (e) {
        setError((e as Error)?.message || "تعذر تحديث حالة الطلب.");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [invokeDev],
  );

  const togglePause = useCallback(
    async (isPaused: boolean, reason?: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await invokeDev({ action: "set_pause", is_paused: isPaused, reason });
        if (res?.settings) setSettings(res.settings);
        return res;
      } catch (e) {
        setError((e as Error)?.message || "تعذر تحديث حالة الإيقاف المؤقت.");
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [invokeDev],
  );

  const getSignedUrl = useCallback(
    async (path: string) => {
      const res = await invokeDev({ action: "get_signed_url", path });
      return String(res?.signed_url || "");
    },
    [invokeDev],
  );

  const messagesByRequest = useMemo(() => {
    const map: Record<string, DevMessage[]> = {};
    for (const m of messages) {
      if (!map[m.request_id]) map[m.request_id] = [];
      map[m.request_id].push(m);
    }
    return map;
  }, [messages]);

  const proposalsByRequest = useMemo(() => {
    const map: Record<string, DevProposal[]> = {};
    for (const p of proposals) {
      if (!map[p.request_id]) map[p.request_id] = [];
      map[p.request_id].push(p);
    }
    return map;
  }, [proposals]);

  const approvalsByProposal = useMemo(() => {
    const map: Record<string, DevApproval[]> = {};
    for (const a of approvals) {
      if (!map[a.proposal_id]) map[a.proposal_id] = [];
      map[a.proposal_id].push(a);
    }
    return map;
  }, [approvals]);

  return {
    members,
    settings,
    requests,
    messages,
    proposals,
    approvals,
    messagesByRequest,
    proposalsByRequest,
    approvalsByProposal,
    selectedRequestId,
    setSelectedRequestId,
    loading,
    busy,
    error,
    setError,
    autoPlay,
    setAutoPlay,
    handsFree,
    setHandsFree,
    speakingMessageId,
    speakingProgress,
    speakMessage,
    stopSpeaking,
    playingSavedAudioId,
    playSavedVoiceMessage,
    recording,
    recordingSeconds,
    startRecording,
    stopRecordingAndSend,
    cancelRecording,
    capturingShot,
    pendingScreenshot,
    setPendingScreenshot,
    captureScreenshot,
    createRequest,
    addMessage,
    approveProposal,
    rejectOrReviseProposal,
    cancelOrArchiveRequest,
    togglePause,
    getSignedUrl,
    reload: loadAll,
  };
}
