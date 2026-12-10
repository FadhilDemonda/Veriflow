export interface FormTypeTone {
  badge: string;
  iconWrap: string;
  iconText: string;
  activeCard: string;
}

const FORM_TYPE_TONES: Record<string, FormTypeTone> = {
  "Permintaan Dashboard": {
    badge: "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]",
    iconWrap: "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]",
    iconText: "text-[var(--st-prog-dot)]",
    activeCard: "bg-[var(--st-prog-bg)] border-[var(--st-prog-border)] text-[var(--st-prog-text)]",
  },
  "Permintaan Form": {
    badge: "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]",
    iconWrap: "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]",
    iconText: "text-[var(--st-req-dot)]",
    activeCard: "bg-[var(--st-req-bg)] border-[var(--st-req-border)] text-[var(--st-req-text)]",
  },
  "Permintaan Data": {
    badge: "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]",
    iconWrap: "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]",
    iconText: "text-[var(--st-done-dot)]",
    activeCard: "bg-[var(--st-done-bg)] border-[var(--st-done-border)] text-[var(--st-done-text)]",
  },
  Jotform: {
    badge: "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]",
    iconWrap: "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]",
    iconText: "text-[var(--st-uat-dot)]",
    activeCard: "bg-[var(--st-uat-bg)] border-[var(--st-uat-border)] text-[var(--st-uat-text)]",
  },
  Alur: {
    badge: "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]",
    iconWrap: "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]",
    iconText: "text-[var(--st-rev-dot)]",
    activeCard: "bg-[var(--st-rev-bg)] border-[var(--st-rev-border)] text-[var(--st-rev-text)]",
  },
};

export function getFormTypeTone(formType?: string): FormTypeTone {
  return (
    FORM_TYPE_TONES[formType ?? ""] ?? {
      badge: "bg-[var(--bg-surface-2)] border-[var(--border-strong)] text-[var(--accent-bright)]",
      iconWrap: "bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--accent-bright)]",
      iconText: "text-[var(--accent-bright)]",
      activeCard: "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]",
    }
  );
}

const AVATAR_TONES = [
  "bg-[var(--st-req-bg)] text-[var(--st-req-text)] border-[var(--st-req-border)]",
  "bg-[var(--st-prog-bg)] text-[var(--st-prog-text)] border-[var(--st-prog-border)]",
  "bg-[var(--st-done-bg)] text-[var(--st-done-text)] border-[var(--st-done-border)]",
  "bg-[var(--st-uat-bg)] text-[var(--st-uat-text)] border-[var(--st-uat-border)]",
  "bg-[var(--st-rev-bg)] text-[var(--st-rev-text)] border-[var(--st-rev-border)]",
  "bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]",
];

export function getAvatarTone(seed?: string): string {
  const s = (seed ?? "").trim();
  if (!s) return AVATAR_TONES[1];
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}
