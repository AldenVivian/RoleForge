"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  useMessageDrafts,
  useGenerateMessage,
  useUpdateDraft,
  useRegenerateDraft,
  useFinalizeDraft,
} from "@/hooks/use-referrals";
import {
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  Send,
  Mail,
  MessageSquare,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import type { MessageDraft } from "@/types/referral";

const channelOptions = [
  { value: "linkedin_dm" as const, label: "LinkedIn DM", icon: Link2 },
  { value: "email" as const, label: "Email", icon: Mail },
  { value: "whatsapp" as const, label: "WhatsApp", icon: MessageSquare },
];

const TEMPLATE_OPTIONS = [
  { value: "warm_1st_degree", label: "Warm (1st Degree)", description: "Direct LinkedIn connection" },
  { value: "cold_2nd_degree", label: "Cold (2nd Degree)", description: "Via mutual connection" },
  { value: "alumni_network", label: "Alumni Network", description: "Same college/university" },
  { value: "community_referrer", label: "Community Referrer", description: "Opted-in RoleForge referrer" },
  { value: "follow_up_gentle", label: "Gentle Follow-Up", description: "5-7 days after initial" },
  { value: "follow_up_final", label: "Final Follow-Up", description: "12-14 days, last nudge" },
] as const;

const CHANNEL_TO_DEFAULT_TEMPLATE: Record<string, string> = {
  linkedin_1st: "warm_1st_degree",
  linkedin_2nd: "cold_2nd_degree",
  community: "community_referrer",
};

const CHANNEL_WORD_LIMITS: Record<string, number> = {
  linkedin_dm: 200,
  email: 250,
  whatsapp: 150,
};

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

interface MessageComposerProps {
  requestId: string;
  contactName?: string;
  contactTitle?: string;
  targetCompany: string;
  targetRole?: string;
  referralChannel: string;
}

export function MessageComposer({
  requestId,
  contactName,
  contactTitle,
  targetCompany,
  targetRole,
  referralChannel,
}: MessageComposerProps) {
  const [channel, setChannel] = useState<
    "linkedin_dm" | "email" | "whatsapp"
  >("whatsapp");
  const [templateType, setTemplateType] = useState<string>(
    CHANNEL_TO_DEFAULT_TEMPLATE[referralChannel] || "warm_1st_degree"
  );
  const [editedMessage, setEditedMessage] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data: drafts, isLoading: loadingDrafts } =
    useMessageDrafts(requestId);
  const generateMessage = useGenerateMessage();
  const updateDraft = useUpdateDraft();
  const regenerateDraft = useRegenerateDraft();
  const finalizeDraft = useFinalizeDraft();

  const latestDraft = drafts?.[0];
  const displayMessage =
    isEditing && editedMessage
      ? editedMessage
      : latestDraft?.message_body_edited || latestDraft?.message_body || "";

  const handleGenerate = async () => {
    try {
      const result = await generateMessage.mutateAsync({
        referral_request_id: requestId,
        channel,
        template_type: templateType,
      });
      setEditedMessage("");
      setIsEditing(false);
      toast.success("Message generated");
    } catch {
      toast.error("Failed to generate message");
    }
  };

  const handleRegenerate = async () => {
    if (!latestDraft) return;
    try {
      await regenerateDraft.mutateAsync({
        draftId: latestDraft.id,
        feedback: feedback || undefined,
      });
      setEditedMessage("");
      setIsEditing(false);
      setShowFeedback(false);
      setFeedback("");
      toast.success("Message regenerated");
    } catch {
      toast.error("Failed to regenerate message");
    }
  };

  const handleSaveEdit = async () => {
    if (!latestDraft || !editedMessage) return;
    try {
      await updateDraft.mutateAsync({
        draftId: latestDraft.id,
        message_body_edited: editedMessage,
      });
      setIsEditing(false);
      toast.success("Edits saved");
    } catch {
      toast.error("Failed to save edits");
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(displayMessage);
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFinalize = async () => {
    if (!latestDraft) return;
    try {
      await finalizeDraft.mutateAsync({
        draftId: latestDraft.id,
        sent_via: channel,
      });
      toast.success("Message marked as sent — follow-up scheduled");
    } catch {
      toast.error("Failed to finalize message");
    }
  };

  const isGenerating = generateMessage.isPending;
  const isRegenerating = regenerateDraft.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          Message Composer
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Context summary */}
        <div className="rounded-lg border bg-muted/50 p-3 text-sm space-y-1">
          <div>
            <span className="font-medium">To:</span> {contactName || "Contact"}
            {contactTitle && (
              <span className="text-muted-foreground">
                {" "}
                — {contactTitle}
              </span>
            )}
          </div>
          <div>
            <span className="font-medium">Company:</span> {targetCompany}
          </div>
          {targetRole && (
            <div>
              <span className="font-medium">Role:</span> {targetRole}
            </div>
          )}
        </div>

        {/* Channel selector */}
        <div className="space-y-2">
          <Label>Channel</Label>
          <div className="flex gap-2">
            {channelOptions.map((opt) => {
              const Icon = opt.icon;
              return (
                <Button
                  key={opt.value}
                  variant={channel === opt.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setChannel(opt.value)}
                  disabled={!!latestDraft?.is_finalized}
                >
                  <Icon className="h-4 w-4 mr-1" />
                  {opt.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Template type selector */}
        {!latestDraft?.is_finalized && (
          <div className="space-y-2">
            <Label>Template</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {TEMPLATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setTemplateType(opt.value)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors",
                    templateType === opt.value
                      ? "border-primary bg-primary/5 text-primary font-medium"
                      : "border-border/50 text-muted-foreground hover:border-border hover:bg-muted/30"
                  )}
                >
                  <div className="font-medium">{opt.label}</div>
                  <div className="text-[10px] opacity-70">{opt.description}</div>
                </button>
              ))}
            </div>
            {latestDraft && (
              <p className="text-[10px] text-muted-foreground">
                Current draft: <span className="font-medium">{TEMPLATE_OPTIONS.find(t => t.value === latestDraft.template_type)?.label || latestDraft.template_type}</span>
              </p>
            )}
          </div>
        )}

        {/* Generate button (no draft yet) */}
        {!latestDraft && !loadingDrafts && (
          <Button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full"
          >
            <Sparkles className="h-4 w-4 mr-2" />
            {isGenerating ? "Generating..." : "Generate Message"}
          </Button>
        )}

        {/* Loading state */}
        {(loadingDrafts || isGenerating || isRegenerating) &&
          !latestDraft && (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/6" />
            </div>
          )}

        {/* Draft display */}
        {latestDraft && (
          <div className="space-y-3">
            {/* Subject line for email */}
            {latestDraft.subject_line && channel === "email" && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  Subject
                </Label>
                <div className="rounded border bg-background px-3 py-2 text-sm">
                  {latestDraft.subject_line}
                </div>
              </div>
            )}

            {/* Message body */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Message{" "}
                  {latestDraft.version > 1 && `(v${latestDraft.version})`}
                </Label>
                <div className="flex items-center gap-1">
                  {latestDraft.is_finalized && (
                    <Badge
                      variant="outline"
                      className="text-green-600 border-green-600"
                    >
                      <Check className="h-3 w-3 mr-1" />
                      Sent via {latestDraft.sent_via}
                    </Badge>
                  )}
                  {latestDraft.message_body_edited && !isEditing && (
                    <Badge variant="secondary" className="text-xs">
                      Edited
                    </Badge>
                  )}
                </div>
              </div>

              {isEditing ? (
                <Textarea
                  value={editedMessage}
                  onChange={(e) => setEditedMessage(e.target.value)}
                  rows={10}
                  className="font-mono text-sm"
                />
              ) : (
                <div className="rounded border bg-background px-3 py-3 text-sm whitespace-pre-wrap leading-relaxed min-h-[120px]">
                  {isRegenerating ? (
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-5/6" />
                      <Skeleton className="h-4 w-4/6" />
                    </div>
                  ) : (
                    displayMessage
                  )}
                </div>
              )}

              {/* Word count */}
              {displayMessage && (
                <div className="flex justify-end">
                  {(() => {
                    const words = countWords(displayMessage);
                    const limit = CHANNEL_WORD_LIMITS[channel] || 200;
                    const isOver = words > limit;
                    return (
                      <span
                        className={`text-xs ${
                          isOver
                            ? "text-destructive font-medium"
                            : "text-muted-foreground"
                        }`}
                      >
                        {words}/{limit} words
                        {isOver && " (over limit)"}
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Action buttons */}
            {!latestDraft.is_finalized && (
              <div className="flex flex-wrap gap-2">
                {isEditing ? (
                  <>
                    <Button
                      size="sm"
                      onClick={handleSaveEdit}
                      disabled={updateDraft.isPending}
                    >
                      <Check className="h-4 w-4 mr-1" />
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setIsEditing(false);
                        setEditedMessage("");
                      }}
                    >
                      Cancel
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditedMessage(displayMessage);
                        setIsEditing(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCopy}
                    >
                      {copied ? (
                        <Check className="h-4 w-4 mr-1" />
                      ) : (
                        <Copy className="h-4 w-4 mr-1" />
                      )}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowFeedback(!showFeedback)}
                      disabled={isRegenerating}
                    >
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Regenerate
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleFinalize}
                      disabled={finalizeDraft.isPending}
                    >
                      <Send className="h-4 w-4 mr-1" />
                      Mark as Sent
                    </Button>
                  </>
                )}
              </div>
            )}

            {/* Regenerate with feedback */}
            {showFeedback && !latestDraft.is_finalized && (
              <div className="space-y-2 rounded-lg border p-3">
                <Label className="text-sm">
                  Feedback (optional)
                </Label>
                <Input
                  placeholder='e.g., "make it shorter", "more formal", "mention my React experience"'
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleRegenerate}
                    disabled={isRegenerating}
                  >
                    {isRegenerating
                      ? "Regenerating..."
                      : "Regenerate"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setShowFeedback(false);
                      setFeedback("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
