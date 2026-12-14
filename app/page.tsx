"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, Check, CheckCheck, ChevronDown, CircleDashed, CircleHelp, ClipboardCheck, Copy, Download, FileText, LoaderCircle, MessageCircle, Pencil, Plus, Printer, Send, ShieldAlert, Trash2, Sparkles } from "lucide-react";
import type { Analysis, Item, ProposedChange } from "@/lib/schema";
import { buildBrief, buildChecklist, buildClientMessage, type CopyFormat } from "@/lib/brief";
import { buildQuestions, type QuestionTone } from "@/lib/questions";
import { flagEnabled } from "@/lib/flags";
import { slotLabel } from "@/lib/slotRules";
import { verifyItems } from "@/lib/verify";
import { checkScope, briefFromItems, type ScopeFlag } from "@/lib/scopeCheck";

const scopeKindLabels: Record<ScopeFlag["kind"], string> = {
  new_deliverable: "New deliverable",
  new_page: "New page",
  new_feature: "New feature",
  new_integration: "New integration",
  new_platform: "New platform",
  changed_deadline: "Changed deadline",
  changed_budget: "Changed budget",
};

const samples = [
  { name: "Quick website", text: "Build a modern website quickly" },
  { name: "Complete website brief", text: "We are opening a neighbourhood bakery in Portland and need a five-page website before our launch on June 15. The audience is local families and office workers. Please include Home, Menu, Our Story, Catering, and Contact pages, with online catering enquiry forms and links to our Instagram. We have a $7,500 budget. The visual direction should feel warm, editorial, and inspired by old European bakeries. We will supply photography and copy. The site should work well on phones and be easy for our team to update." },
  { name: "Product landing page", text: "We need a landing page for our new project management tool. The goal is to get people to sign up for a free trial. Keep it straightforward and polished. We should be ready before the next product announcement." },
  { name: "Hinglish request", text: "Humein apne naye café ke liye ek website chahiye. Menu aur location dikhana hai, aur logon ko table book karne ka option dena hai. Design thoda warm aur modern ho. Budget abhi decide nahi hua." },
  { name: "Mobile app", text: "We want an iOS and Android app for our running club so members can see weekly routes, RSVP for runs, and share their pace goals. Keep onboarding simple. We'd like to launch this fall." },
];

type Tab = "brief" | "checklist" | "questions";
const SESSION_KEY = "briefready.session.v1";
const groups = [
  { key: "confirmed", title: "Confirmed", icon: Check, mark: "✓", description: "Clearly stated in the request." },
  { key: "unclear", title: "Unclear", icon: CircleHelp, mark: "?", description: "Needs a little more definition." },
  { key: "missing", title: "Missing", icon: ArrowDown, mark: "—", description: "Worth confirming with your client." },
  { key: "not_checked", title: "Not checked in limited mode", icon: CircleDashed, mark: "○", description: "The rules-only checker cannot assess this slot." },
] as const;

export default function HomePage() {
  const [text, setText] = useState("");
  const [sampleMenu, setSampleMenu] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"limited" | "ai" | "">("");
  const [tab, setTab] = useState<Tab>("brief");
  const [copied, setCopied] = useState(false);
  const [copyFormat, setCopyFormat] = useState<CopyFormat>("plain");
  const [questionTone, setQuestionTone] = useState<QuestionTone>("friendly");
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyMode, setReplyMode] = useState<"ai" | "limited" | "">("");
  const [replyHadChanges, setReplyHadChanges] = useState(false);
  const [proposedChanges, setProposedChanges] = useState<ProposedChange[]>([]);
  const [acceptedReplySources, setAcceptedReplySources] = useState<Record<string, string>>({});
  const [scopeText, setScopeText] = useState("");
  const [scopeFlags, setScopeFlags] = useState<ScopeFlag[]>([]);
  const [scopeChecked, setScopeChecked] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<{ start: number; end: number } | null>(null);
  const [announce, setAnnounce] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [analyzedAt, setAnalyzedAt] = useState(0);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [restored, setRestored] = useState(false);
  const quoteMarkRef = useRef<HTMLElement>(null);
  const findingsHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    quoteMarkRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedQuote]);

  // After a fresh analysis, move focus to the results so keyboard and screen-reader users land there.
  useEffect(() => {
    if (analyzedAt > 0) findingsHeadingRef.current?.focus();
  }, [analyzedAt]);

  // Restore a saved session from this browser (device-local only, never a server).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { text?: string; analysis?: Analysis | null; mode?: "limited" | "ai" | "" };
      if (typeof saved.text === "string") setText(saved.text);
      if (saved.analysis) {
        setAnalysis(saved.analysis);
        setMode(saved.mode ?? "");
        setRestored(true);
      }
    } catch {
      // ignore unreadable or disabled storage
    }
  }, []);

  // Keep the saved session in step with the work; clearing both removes it.
  useEffect(() => {
    try {
      if (!text && !analysis) { localStorage.removeItem(SESSION_KEY); return; }
      localStorage.setItem(SESSION_KEY, JSON.stringify({ text, analysis, mode }));
    } catch {
      // ignore storage failures (private mode, quota)
    }
  }, [text, analysis, mode]);

  // Global shortcuts: "?" opens the keyboard help, Escape closes it.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (event.key === "?" && !typing) { event.preventDefault(); setShowHelp((open) => !open); }
      if (event.key === "Escape") setShowHelp(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const confirmedCount = analysis?.items.filter((item) => item.label === "confirmed").length ?? 0;
  const allItems = analysis?.items ?? [];
  const schemaSlotsEnabled = flagEnabled("SCHEMA_SLOTS");
  const replyLoopEnabled = flagEnabled("REPLY_LOOP");
  const brief = useMemo(() => analysis ? buildBrief(analysis, copyFormat, schemaSlotsEnabled) : "", [analysis, copyFormat, schemaSlotsEnabled]);
  const checklist = useMemo(() => analysis ? buildChecklist(analysis, copyFormat, schemaSlotsEnabled) : "", [analysis, copyFormat, schemaSlotsEnabled]);
  const questions = useMemo(() => buildQuestions(analysis ?? { projectType: "other", items: [] }, questionTone, schemaSlotsEnabled), [analysis, questionTone, schemaSlotsEnabled]);
  const clientMessage = useMemo(() => analysis ? buildClientMessage(analysis, questions, schemaSlotsEnabled) : "", [analysis, questions, schemaSlotsEnabled]);
  const activeText = tab === "brief" ? brief : tab === "checklist" ? checklist : questions.map((question, index) => `${index + 1}. ${question}`).join("\n");
  const openCount = allItems.filter((item) => item.label === "unclear" || item.label === "missing").length;

  function loadSample(sample: string) {
    setText(sample);
    setAnalysis(null);
    setSelectedQuote(null);
    setReplyText("");
    setReplyError("");
    setReplyMode("");
    setReplyHadChanges(false);
    setProposedChanges([]);
    setAcceptedReplySources({});
    setScopeText("");
    setScopeFlags([]);
    setScopeChecked(false);
    setSampleMenu(false);
    setError("");
  }

  function reviewScope() {
    if (!analysis || !scopeText.trim()) return;
    const flags = checkScope(briefFromItems(analysis.items), scopeText);
    setScopeFlags(flags);
    setScopeChecked(true);
    setAnnounce(flags.length ? `${flags.length} possible scope ${flags.length === 1 ? "change" : "changes"} found.` : "No scope changes found. This message fits the agreed brief.");
  }

  function acceptScopeFlag(flag: ScopeFlag) {
    const id = `scope-${flag.slot}-${Date.now()}`;
    setAnalysis((current) => current ? {
      ...current,
      items: [...current.items, {
        id, slot: flag.slot, label: "unclear", text: flag.quote, quote: flag.quote,
        quoteSource: "reply", editedByUser: true, whyUnclear: `${scopeKindLabels[flag.kind]} raised in a later message. ${flag.note}`,
      }],
    } : current);
    setAcceptedReplySources((current) => ({ ...current, [id]: scopeText }));
    setScopeFlags((current) => current.filter((entry) => entry !== flag));
  }

  function updateItem(itemId: string, update: (item: Item) => Item) {
    setAnalysis((current) => current ? {
      ...current,
      items: current.items.map((item) => item.id === itemId ? { ...update(item), editedByUser: true } : item),
    } : current);
  }

  function updateItemQuote(itemId: string, quote: string) {
    updateItem(itemId, (item) => ({ ...item, quote, quoteMatch: undefined, downgraded: undefined }));
  }

  function verifyEditedQuote(itemId: string) {
    if (!flagEnabled("VERIFY")) return;
    const sourceText = acceptedReplySources[itemId] ?? text;
    setAnalysis((current) => current ? {
      ...current,
      items: current.items.map((item) => item.id === itemId
        ? { ...verifyItems(sourceText, [item.label === "missing" ? { ...item, label: "unclear" } : item])[0], editedByUser: true }
        : item),
    } : current);
  }

  function updateItemLabel(itemId: string, label: Item["label"]) {
    const current = analysis?.items.find((item) => item.id === itemId);
    if (!current) return;
    const sourceText = acceptedReplySources[itemId] ?? text;
    if (label !== "missing" && (!current.quote || !sourceText.includes(current.quote))) {
      setError("Confirmed and unclear items need an exact quote from their source. Add one while editing the item.");
      return;
    }
    setError("");
    updateItem(itemId, (item) => label === "missing"
      ? { ...item, label, text: "To be confirmed", quote: undefined, quoteMatch: undefined, downgraded: undefined }
      : { ...item, label, downgraded: undefined });
  }

  async function reviewReply() {
    if (!analysis || !replyText.trim()) return;
    setReplyError("");
    setProposedChanges([]);
    setReplyMode("");
    setReplyHadChanges(false);
    setReplyLoading(true);
    try {
      const response = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, items: analysis.items, reply: replyText }),
      });
      const data = await response.json() as { proposedChanges?: ProposedChange[]; error?: string };
      if (!response.ok) throw new Error(data.error || "We couldn't review that reply. Please try again.");
      const changes = data.proposedChanges ?? [];
      setProposedChanges(changes);
      setReplyHadChanges(Boolean(changes.length));
      setReplyMode(response.headers.get("x-reply-mode") === "limited" ? "limited" : "ai");
      setAnnounce(changes.length ? `${changes.length} reply ${changes.length === 1 ? "update" : "updates"} suggested. Review each before it applies.` : "No grounded updates found in that reply.");
    } catch (caught) {
      setReplyError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setReplyLoading(false);
    }
  }

  function acceptReplyChange(change: ProposedChange) {
    setAnalysis((current) => {
      if (!current) return current;
      const target = current.items.find((item) => item.id === change.itemId) ??
        current.items.find((item) => item.slot === change.slot && (item.label === "unclear" || item.label === "missing"));
      if (!target || (target.label !== "unclear" && target.label !== "missing")) return current;
      return {
        ...current,
        items: current.items.map((item) => item.id === target.id ? {
          ...item,
          label: change.newLabel,
          text: change.newText,
          quote: change.quote,
          quoteSource: "reply",
          editedByUser: true,
          quoteMatch: undefined,
          downgraded: undefined,
          whyUnclear: change.newLabel === "unclear" ? item.whyUnclear : undefined,
        } : item),
      };
    });
    if (change.itemId) setAcceptedReplySources((current) => ({ ...current, [change.itemId as string]: replyText }));
    setProposedChanges((current) => current.filter((proposal) => proposal.itemId !== change.itemId));
    setAnnounce(`Change accepted. ${slotLabel(analysis?.projectType ?? "other", change.slot)} updated in the brief.`);
  }

  async function handleAnalyze() {
    setError("");
    setAnalysis(null);
    setReplyText("");
    setReplyError("");
    setProposedChanges([]);
    setAcceptedReplySources({});
    setScopeText("");
    setScopeFlags([]);
    setScopeChecked(false);
    setReplyMode("");
    setReplyHadChanges(false);
    setLoading(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }),
      });
      const data: Analysis | { error?: string } = await response.json();
      if (!response.ok) throw new Error("error" in data && data.error ? data.error : "We couldn't read that request. Please try again.");
      const result = data as Analysis;
      setAnalysis(result);
      setMode(response.headers.get("x-analysis-mode") === "limited" ? "limited" : "ai");
      const confirmed = result.items.filter((item) => item.label === "confirmed").length;
      setAnnounce(`Analysis ready. ${confirmed} confirmed ${confirmed === 1 ? "detail" : "details"}, ${result.items.length - confirmed} to explore.`);
      setAnalyzedAt((count) => count + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyText() {
    if (!activeText) return;
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Copying isn't available here. You can select and copy the text instead.");
    }
  }

  async function copyClientMessage() {
    if (!clientMessage) return;
    try {
      await navigator.clipboard.writeText(clientMessage);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 1600);
      setAnnounce("Client message copied to clipboard.");
    } catch {
      setError("Copying isn't available here. You can select and copy the text instead.");
    }
  }

  function downloadBrief() {
    if (!analysis) return;
    const markdown = buildBrief(analysis, "markdown", schemaSlotsEnabled);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "project-brief.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setAnnounce("Brief downloaded as a Markdown file.");
  }

  function printBrief() {
    if (typeof window !== "undefined") window.print();
  }

  function clearSession() {
    setText("");
    setAnalysis(null);
    setMode("");
    setRestored(false);
    setSelectedQuote(null);
    setReplyText("");
    setReplyError("");
    setReplyMode("");
    setReplyHadChanges(false);
    setProposedChanges([]);
    setAcceptedReplySources({});
    setScopeText("");
    setScopeFlags([]);
    setScopeChecked(false);
    setEditingItemId(null);
    setError("");
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setAnnounce("Session cleared. Nothing is saved in this browser now.");
  }

  const hasSession = Boolean(text.trim() || analysis);

  return (
    <main className="app-shell">
      <div aria-live="polite" role="status" className="sr-only">{announce}</div>
      {showHelp && <KeyboardHelp onClose={() => setShowHelp(false)} />}
      <header className="topbar">
        <a href="#main" className="brand" aria-label="BriefReady home">
          <span className="brand-mark"><span /><span /><span /></span>
          <span>brief<span className="brand-light">ready</span></span>
        </a>
        <div className="topbar-right"><span className="topbar-caption">A clearer start to every project</span>{hasSession && <button type="button" className="clear-button" onClick={clearSession}><Trash2 size={13} strokeWidth={1.8} /> Clear</button>}<button type="button" className="help-button" onClick={() => setShowHelp(true)} aria-haspopup="dialog">Keyboard shortcuts <kbd>?</kbd></button></div>
      </header>

      <section className="intro" id="main">
        <div className="eyebrow"><span className="eyebrow-line" /> PROJECT INTAKE, REFINED</div>
        <div className="intro-row">
          <div><h1>Good work starts<br />with <em>good questions.</em></h1><p className="intro-copy">Bring the first conversation into focus. Find what is decided, what needs clarity, and what to ask next.</p></div>
          <div className="intro-index"><span>YOUR WORKSPACE</span><strong>01 <i>/</i> 03</strong><span>PASTE · REVIEW · ALIGN</span></div>
        </div>
      </section>

      {analysis && <div className="status-banner" role="status">
        <span className="status-dot" aria-hidden="true" />
        <p>
          <strong>{confirmedCount} {confirmedCount === 1 ? "detail is" : "details are"} set with exact wording.</strong>{" "}
          {openCount > 0
            ? `${openCount} ${openCount === 1 ? "point" : "points"} still ${openCount === 1 ? "needs" : "need"} a quick check with your client. Open the Questions tab to close the gaps, or copy a ready-to-send message below.`
            : "Nothing is left open. The brief is ready to share."}
        </p>
      </div>}

      <section className="workspace" aria-label="BriefReady workspace">
        <section className="pane request-pane" aria-labelledby="request-title">
          <div className="pane-header"><div><span className="step-number">01</span><h2 id="request-title">The request</h2></div><span className="subtle-label">CLIENT INPUT</span></div>
          <p className="pane-intro">Start with the words you already have. Rough is perfectly fine.</p>
          <label htmlFor="request-input" className="sr-only">Paste the client project request</label>
          <textarea id="request-input" value={text} maxLength={6000} onChange={(event) => { setText(event.target.value); setSelectedQuote(null); }} placeholder="Paste the project request here…" aria-describedby="request-count" />
          <div className="editor-footer"><span id="request-count">{text.length.toLocaleString()} <span>/ 6,000</span></span><span className="privacy-note"><span className="privacy-dot" /> Only used to create this brief</span></div>
          {restored && <p className="restored-note" role="status">Picked up where you left off. This stays in your browser only. <button type="button" onClick={clearSession}>Start fresh</button></p>}
          {selectedQuote && <div className="source-highlight" aria-label="Matched phrase in the original request">
            {selectedQuote.start > 0 && <span aria-hidden="true">…</span>}{text.slice(Math.max(0, selectedQuote.start - 52), selectedQuote.start)}<mark ref={quoteMarkRef}>{text.slice(selectedQuote.start, selectedQuote.end)}</mark>{text.slice(selectedQuote.end, Math.min(text.length, selectedQuote.end + 52))}{selectedQuote.end < text.length && <span aria-hidden="true">…</span>}
          </div>}
          <div className="request-actions">
            <div className="sample-wrap">
              <button className="sample-button" type="button" aria-expanded={sampleMenu} onClick={() => setSampleMenu((open) => !open)}>Load sample <ChevronDown size={14} strokeWidth={1.7} /></button>
              {sampleMenu && <div className="sample-menu" role="menu">{samples.map((sample) => <button key={sample.name} role="menuitem" type="button" onClick={() => loadSample(sample.text)}>{sample.name}<ArrowRight size={13} /></button>)}</div>}
            </div>
            <button className="analyze-button" type="button" onClick={handleAnalyze} disabled={loading || !text.trim()}>{loading ? <><LoaderCircle size={15} className="spin" /> Reading request</> : <>Find the details <ArrowRight size={15} /></>}</button>
          </div>
          {error && <p className="error-message" role="alert">{error}</p>}
          <div className="input-note"><Sparkles size={14} strokeWidth={1.7} /><span>No perfect brief required. Start wherever you are.</span></div>
        </section>

        <section className="pane findings-pane" aria-labelledby="findings-title">
          <div className="pane-header"><div><span className="step-number">02</span><h2 id="findings-title" ref={findingsHeadingRef} tabIndex={-1}>The details</h2></div>{analysis && <span className="type-pill">{analysis.projectType.replaceAll("_", " ")}</span>}</div>
          {!analysis && !loading && <div className="empty-state"><div className="empty-icon"><FileText size={23} strokeWidth={1.4} /></div><h3>A little clarity, at a glance.</h3><p>Project details will find their place here, ready for a closer look.</p><div className="empty-rule" /><span>WAITING FOR YOUR REQUEST</span></div>}
          {loading && <div className="loading-state"><LoaderCircle size={24} className="spin" /><span>Reading between the lines</span><span className="loading-small">Pulling out the details that matter.</span></div>}
          {analysis && <>
            {mode === "limited" && <div className="limited-banner" role="status"><Sparkles size={13} /> Rules engine · no AI · nothing stored</div>}
            <div className="finding-summary"><span>{confirmedCount} details with exact wording</span><span className="summary-divider" /><span>{allItems.length - confirmedCount} to explore</span></div>
            <div className="section-chips" role="group" aria-label="Jump to a section">
              {groups.map((group) => {
                const count = allItems.filter((item) => item.label === group.key).length;
                if (!count) return null;
                return <button key={group.key} type="button" className={`section-chip ${group.key}`}
                  onClick={() => document.getElementById(`group-${group.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  aria-label={`Jump to ${group.title}, ${count} ${count === 1 ? "item" : "items"}`}>
                  {group.title} <span>{String(count).padStart(2, "0")}</span>
                </button>;
              })}
            </div>
            <div className="groups">
              {groups.map((group) => {
                const entries = allItems.filter((item) => item.label === group.key);
                return <div className="finding-group" id={`group-${group.key}`} key={group.key}>
                  <div className="group-heading"><div className={`group-icon ${group.key}`}><group.icon size={13} strokeWidth={1.8} /></div><h3>{group.title}</h3><span className="group-count">{String(entries.length).padStart(2, "0")}</span><span className="group-description">{group.description}</span></div>
                  {entries.length === 0 ? <p className="no-items">Nothing to flag here yet.</p> : entries.map((item) => <FindingCard
                    key={item.id}
                    item={item}
                    slotTitle={slotLabel(analysis.projectType, item.slot)}
                    canConfirm={Boolean(item.quote && (acceptedReplySources[item.id] ?? text).includes(item.quote))}
                    canEdit={schemaSlotsEnabled}
                    editing={editingItemId === item.id}
                    onToggleEdit={() => { setEditingItemId(editingItemId === item.id ? null : item.id); setError(""); }}
                    onTextChange={(value) => updateItem(item.id, (current) => ({ ...current, text: value }))}
                    onQuoteChange={(value) => updateItemQuote(item.id, value)}
                    onQuoteBlur={() => verifyEditedQuote(item.id)}
                    onLabelChange={(value) => updateItemLabel(item.id, value)}
                    onSelect={() => item.quoteMatch && setSelectedQuote(item.quoteMatch)}
                  />)}
                </div>;
              })}
            </div>
          </>}
        </section>

        <section className="pane deliverable-pane" aria-labelledby="deliverable-title">
          <div className="pane-header"><div><span className="step-number">03</span><h2 id="deliverable-title">The next step</h2></div><ClipboardCheck size={16} className="header-icon" strokeWidth={1.5} /></div>
          <p className="pane-intro">A useful starting point for the conversation ahead.</p>
          <div className="tab-list" role="tablist" aria-label="Project summary">
            <button type="button" role="tab" aria-selected={tab === "brief"} className={tab === "brief" ? "active" : ""} onClick={() => setTab("brief")}><FileText size={14} /> Brief</button>
            <button type="button" role="tab" aria-selected={tab === "checklist"} className={tab === "checklist" ? "active" : ""} onClick={() => setTab("checklist")}><CheckCheck size={14} /> Checklist</button>
            <button type="button" role="tab" aria-selected={tab === "questions"} className={tab === "questions" ? "active" : ""} onClick={() => setTab("questions")}><MessageCircle size={14} /> Questions</button>
          </div>
          {analysis && schemaSlotsEnabled && tab !== "questions" && <label className="format-control">Copy format
            <select value={copyFormat} onChange={(event) => setCopyFormat(event.target.value as CopyFormat)} aria-label="Copy format">
              <option value="plain">Plain text</option><option value="markdown">Markdown</option>
            </select>
          </label>}
          {analysis && schemaSlotsEnabled && tab === "questions" && <div className="question-toolbar">
            <span>QUESTION TONE</span>
            <div className="tone-toggle" role="group" aria-label="Question tone">
              <button type="button" aria-pressed={questionTone === "friendly"} className={questionTone === "friendly" ? "selected" : ""} onClick={() => setQuestionTone("friendly")}>Friendly</button>
              <button type="button" aria-pressed={questionTone === "formal"} className={questionTone === "formal" ? "selected" : ""} onClick={() => setQuestionTone("formal")}>Formal</button>
            </div>
          </div>}
          <div role="tabpanel" className="deliverable-content" aria-live="polite">
            {!analysis ? <div className="deliverable-empty"><div className="deliverable-glyph">✳</div><p>Your working brief will take shape here.</p><span>Clear enough to share. Easy enough to change.</span></div> : tab === "questions" ? <>
              <QuestionsPanel questions={schemaSlotsEnabled && !showAllQuestions ? questions.slice(0, 7) : questions} hasMore={schemaSlotsEnabled && questions.length > 7} expanded={showAllQuestions} onToggle={() => setShowAllQuestions((open) => !open)} />
              {replyLoopEnabled && <ReplyLoopPanel
                replyText={replyText}
                onReplyTextChange={(value) => { setReplyText(value); setReplyError(""); setProposedChanges([]); setReplyMode(""); setReplyHadChanges(false); }}
                onSubmit={reviewReply}
                loading={replyLoading}
                error={replyError}
                mode={replyMode}
                replyHadChanges={replyHadChanges}
                changes={proposedChanges}
                items={allItems}
                projectType={analysis.projectType}
                onAccept={acceptReplyChange}
                onReject={(change) => setProposedChanges((current) => current.filter((proposal) => proposal.itemId !== change.itemId))}
              />}
              {replyLoopEnabled && <ScopeCheckPanel
                scopeText={scopeText}
                onScopeTextChange={(value) => { setScopeText(value); setScopeChecked(false); setScopeFlags([]); }}
                onCheck={reviewScope}
                checked={scopeChecked}
                flags={scopeFlags}
                projectType={analysis.projectType}
                onAccept={acceptScopeFlag}
                onDismiss={(flag) => setScopeFlags((current) => current.filter((entry) => entry !== flag))}
              />}
            </> : <pre className="plain-output">{activeText || "Nothing to show yet."}</pre>}
          </div>
          <button type="button" className="copy-button" onClick={copyText} disabled={!analysis || !activeText}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied to clipboard" : `Copy ${tab}`}</button>
          <div className="export-actions">
            <button type="button" onClick={copyClientMessage} disabled={!analysis}>{copiedMessage ? <Check size={13} /> : <Send size={13} />}{copiedMessage ? "Message copied" : "Copy as message"}</button>
            <button type="button" onClick={downloadBrief} disabled={!analysis}><Download size={13} /> Download .md</button>
            <button type="button" onClick={printBrief} disabled={!analysis}><Printer size={13} /> Print or PDF</button>
          </div>
          <div className="deliverable-footnote"><span>✳</span> A first draft to build on together.</div>
        </section>
      </section>

      <footer className="site-footer"><span>BRIEFREADY <span className="footer-sep">·</span> MAKE ROOM FOR THE GOOD QUESTIONS</span><span><a href="/evidence" className="footer-link">Evidence</a> <span className="footer-sep">·</span> THOUGHTFUL WORK, FROM THE VERY FIRST WORD.</span></footer>

      {analysis && <div className="print-sheet">
        <h1>Project brief</h1>
        <p className="print-type">{analysis.projectType.replaceAll("_", " ")}</p>
        <pre>{brief}</pre>
        {questions.length > 0 && <>
          <h2>Questions to confirm</h2>
          <ol>{questions.map((question, index) => <li key={index}>{question}</li>)}</ol>
        </>}
        <p className="print-foot">Prepared with BriefReady. Items shown as To be confirmed were not stated in the request.</p>
      </div>}
    </main>
  );
}

function FindingCard({ item, slotTitle, canConfirm, canEdit, editing, onToggleEdit, onTextChange, onQuoteChange, onQuoteBlur, onLabelChange, onSelect }: {
  item: Item;
  slotTitle: string;
  canConfirm: boolean;
  canEdit: boolean;
  editing: boolean;
  onToggleEdit: () => void;
  onTextChange: (value: string) => void;
  onQuoteChange: (value: string) => void;
  onQuoteBlur: () => void;
  onLabelChange: (value: Item["label"]) => void;
  onSelect: () => void;
}) {
  const canLocate = Boolean(item.quoteMatch);
  function handleKey(event: React.KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-finding-card]"));
      const index = cards.indexOf(event.currentTarget);
      cards[index + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
    } else if (event.key === "Enter" && canLocate) {
      event.preventDefault();
      onSelect();
    } else if ((event.key === "e" || event.key === "E") && canEdit && !editing) {
      event.preventDefault();
      onToggleEdit();
    } else if (event.key === "Escape" && editing) {
      event.preventDefault();
      onToggleEdit();
    }
  }
  return <article className={`finding-card ${item.label}${item.editedByUser ? " edited" : ""}`} tabIndex={0} data-finding-card onKeyDown={handleKey}
    aria-label={`${slotTitle}, ${item.label === "not_checked" ? "not checked" : item.label}. ${item.label === "missing" ? "To be confirmed" : item.text}`}>
    <div className="finding-card-title"><span className={`item-badge ${item.label}`}>{item.label === "confirmed" ? "✓  Confirmed" : item.label === "unclear" ? "?  Unclear" : item.label === "missing" ? "—  Missing" : "○  Not checked in limited mode"}</span><span className="item-slot">{slotTitle}</span>{item.editedByUser && <span className="edited-note">Edited by you</span>}
      {canLocate && <button type="button" className="source-link" onClick={onSelect}>View source</button>}
      {canEdit && <button type="button" className="edit-toggle" onClick={onToggleEdit} aria-label={`${editing ? "Finish editing" : "Edit"} ${slotTitle}`}>{editing ? <Check size={13} /> : <Pencil size={12} />}{editing ? "Done" : "Edit"}</button>}
    </div>
    {editing ? <div className="item-editor">
      <label>Item text<textarea value={item.text} onChange={(event) => onTextChange(event.target.value)} rows={2} /></label>
      <label>Exact quote<input value={item.quote ?? ""} onChange={(event) => onQuoteChange(event.target.value)} onBlur={onQuoteBlur} placeholder="Copy a phrase from the request" /></label>
      <label>Status<select value={item.label} onChange={(event) => onLabelChange(event.target.value as Item["label"])}>
        <option value="confirmed" disabled={!canConfirm}>Confirmed</option>
        <option value="unclear" disabled={!canConfirm}>Unclear</option>
        <option value="missing">Missing</option>
      </select></label>
    </div> : <p>{item.label === "missing" ? "To be confirmed" : item.text}</p>}
    {!editing && item.quote && <blockquote><span>“</span>{item.quote}<span>”</span>{item.quoteMatch?.kind === "near" && <small> Approximate match</small>}</blockquote>}
    {item.whyItMatters && item.label === "missing" && <p className="why-unclear">{item.whyItMatters}</p>}
    {item.whyUnclear && <p className="why-unclear">{item.whyUnclear}</p>}
    {item.downgraded && <span className="downgraded-note">Downgraded: source phrase could not be found</span>}
    {item.question && <p className="inline-question"><MessageCircle size={12} /> {item.question}</p>}
  </article>;
}

function QuestionsPanel({ questions, hasMore, expanded, onToggle }: { questions: string[]; hasMore: boolean; expanded: boolean; onToggle: () => void }) {
  if (!questions.length) return <div className="question-empty">Everything has a starting point.<br />No open questions to surface yet.</div>;
  return <div className="questions-list">{questions.map((question, index) => <div className="question-row" key={`${index}-${question}`}><span>{String(index + 1).padStart(2, "0")}</span><p>{question}</p></div>)}{hasMore && <button type="button" className="show-all-questions" onClick={onToggle}>{expanded ? "Show fewer" : "Show all"}</button>}</div>;
}

function ReplyLoopPanel({ replyText, onReplyTextChange, onSubmit, loading, error, mode, replyHadChanges, changes, items, projectType, onAccept, onReject }: {
  replyText: string;
  onReplyTextChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string;
  mode: "ai" | "limited" | "";
  replyHadChanges: boolean;
  changes: ProposedChange[];
  items: Item[];
  projectType: Analysis["projectType"];
  onAccept: (change: ProposedChange) => void;
  onReject: (change: ProposedChange) => void;
}) {
  return <section className="reply-panel" aria-labelledby="reply-panel-title">
    <div className="reply-panel-heading"><span className="eyebrow-line" /><h3 id="reply-panel-title">Paste client reply</h3></div>
    <label className="sr-only" htmlFor="client-reply">Paste the client's reply</label>
    <textarea id="client-reply" value={replyText} onChange={(event) => onReplyTextChange(event.target.value)} placeholder="Add the client's answer to your questions…" maxLength={6000} />
    {error && <p className="error-message" role="alert">{error}</p>}
    <button className="review-reply-button" type="button" disabled={loading || !replyText.trim()} onClick={onSubmit}>{loading ? <><LoaderCircle size={13} className="spin" /> Reviewing reply</> : "Suggest updates"}<ArrowRight size={13} /></button>
    {changes.length > 0 && <div className="proposal-list" aria-label="Suggested changes">
      <div className="proposal-intro">Review each suggested change. Nothing updates until you accept it.</div>
      {changes.map((change, index) => {
        const current = items.find((item) => item.id === change.itemId) ?? items.find((item) => item.slot === change.slot);
        if (!current) return null;
        const title = slotLabel(projectType, change.slot);
        return <article className="proposal-card" key={(change.itemId ?? change.slot) + "-" + index}>
          <div className="proposal-slot">{title}</div>
          <div className="proposal-diff"><p><span>BEFORE · {current.label.toUpperCase()}</span>{current.label === "missing" ? "To be confirmed" : current.text}</p><ArrowRight size={14} /><p><span>AFTER · {change.newLabel.toUpperCase()}</span>{change.newText}</p></div>
          <blockquote>“{change.quote}”</blockquote>
          <div className="proposal-actions"><button type="button" className="proposal-reject" onClick={() => onReject(change)}>Reject</button><button type="button" className="proposal-accept" onClick={() => onAccept(change)}><Check size={13} /> Accept</button></div>
        </article>;
      })}
    </div>}
    {mode && !replyHadChanges && changes.length === 0 && <p className="reply-limited-note" role="status">No grounded updates found in that reply. Nothing was changed.</p>}
  </section>;
}

function ScopeCheckPanel({ scopeText, onScopeTextChange, onCheck, checked, flags, projectType, onAccept, onDismiss }: {
  scopeText: string;
  onScopeTextChange: (value: string) => void;
  onCheck: () => void;
  checked: boolean;
  flags: ScopeFlag[];
  projectType: Analysis["projectType"];
  onAccept: (flag: ScopeFlag) => void;
  onDismiss: (flag: ScopeFlag) => void;
}) {
  return <section className="reply-panel scope-panel" aria-labelledby="scope-panel-title">
    <div className="reply-panel-heading"><span className="eyebrow-line" /><h3 id="scope-panel-title">Check a new message</h3></div>
    <p className="reply-limited-note">Paste a later client message to compare it against the agreed brief. Nothing changes until you accept it.</p>
    <label className="sr-only" htmlFor="scope-message">Paste a later client message</label>
    <textarea id="scope-message" value={scopeText} onChange={(event) => onScopeTextChange(event.target.value)} placeholder="Paste a message the client sent after you agreed the brief…" maxLength={6000} />
    <button className="review-reply-button" type="button" disabled={!scopeText.trim()} onClick={onCheck}>Check for scope changes <ArrowRight size={13} /></button>
    {flags.length > 0 && <div className="proposal-list" aria-label="Possible scope changes">
      <div className="proposal-intro" role="status">{flags.length} possible scope {flags.length === 1 ? "change" : "changes"} found. Review each one.</div>
      {flags.map((flag, index) => <article className="proposal-card scope-flag" key={`${flag.kind}-${index}`}>
        <div className="scope-flag-kind"><ShieldAlert size={12} /> {scopeKindLabels[flag.kind]}<span>{slotLabel(projectType, flag.slot)}</span></div>
        <blockquote>“{flag.quote}”</blockquote>
        <p className="scope-brief-line">{flag.note}{flag.briefValue ? ` Current brief: ${flag.briefValue}.` : ""}</p>
        <div className="proposal-actions"><button type="button" className="proposal-reject" onClick={() => onDismiss(flag)}>Dismiss</button><button type="button" className="proposal-accept" onClick={() => onAccept(flag)}><Plus size={13} /> Add to brief</button></div>
      </article>)}
    </div>}
    {checked && flags.length === 0 && <p className="reply-limited-note" role="status">No scope changes found. This message fits the agreed brief.</p>}
  </section>;
}

function KeyboardHelp({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  const shortcuts = [
    { keys: "? ", label: "Open or close this help" },
    { keys: "Tab", label: "Move through controls in order" },
    { keys: "↑ ↓", label: "Move between detail cards (when one is focused)" },
    { keys: "Enter", label: "View the source phrase for the focused detail" },
    { keys: "E", label: "Edit the focused detail" },
    { keys: "Esc", label: "Cancel an edit, or close this help" },
  ];
  return <div className="help-overlay" role="presentation" onClick={onClose}>
    <div className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(event) => event.stopPropagation()}>
      <h2 id="help-title">Keyboard shortcuts</h2>
      <dl>{shortcuts.map((row) => <div className="help-row" key={row.label}><dt><kbd>{row.keys}</kbd></dt><dd>{row.label}</dd></div>)}</dl>
      <button type="button" ref={closeRef} className="help-close" onClick={onClose}>Close</button>
    </div>
  </div>;
}
