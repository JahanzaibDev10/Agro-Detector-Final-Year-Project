import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Send,
  Plus,
  Trash2,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Sprout,
  MessageSquare,
  ArrowUpRight,
  Leaf,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Button,
  Badge,
  Notice,
  Confirm,
  Toggle,
} from "../../components/ui";
import { useApp } from "../../contexts/AppContext";
import { db, dialogflowService } from "../../services/data";
import { write, uid } from "../../services/storage";
import type { Conversation } from "../../types";
const suggestions = [
  "Which crop is suitable for loamy soil?",
  "How can I identify cotton leaf diseases?",
  "What should I consider before irrigating?",
  "How does weather affect cotton farming?",
  "What fertilizer is suitable for wheat?",
];
export default function Chatbot() {
  const { user, toast, online } = useApp();
  const { i18n } = useTranslation();
  const [params] = useSearchParams();
  const context = db
    .history()
    .find((r) => r.id === params.get("context") && r.owner === user!.id);
  const [consent, setConsent] = useState(false);
  const [active, setActive] = useState("");
  const conversations = db.conversations().filter((c) => c.owner === user!.id);
  const conversation = conversations.find((c) => c.id === active);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [clear, setClear] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [conversation?.messages.length, busy]);
  async function save(c: Conversation) {
    const all = db.conversations();
    return commit(
      "conversations",
      all.some((v) => v.id === c.id)
        ? all.map((v) => (v.id === c.id ? c : v))
        : [c, ...all],
    );
  }
  async function send(value = text) {
    if (!value.trim() || busy) return;
    if (!online) {
      setError("You’re offline. Reconnect to continue this conversation.");
      return;
    }
    setBusy(true);
    setError("");
    const c: Conversation = conversation
      ? { ...conversation, messages: [...conversation.messages] }
      : { id: uid(), owner: user!.id, title: value.slice(0, 36), messages: [] };
    c.messages.push({ id: uid(), role: "user", text: value });
    if (!(await save(c))) {
      setBusy(false);
      return;
    }
    setActive(c.id);
    setText("");
    if (!MOCK_MODE) {
      setBusy(false);
      return;
    }
    try {
      const answer = await dialogflowService.send(
        value,
        i18n.language === "ur",
        consent && context
          ? `${context.prediction}, ${context.confidence}% simulated confidence`
          : undefined,
      );
      c.messages.push({ id: uid(), role: "assistant", text: answer });
      save(c);
    } catch (e) {
      setError((e as Error).message);
      setText(value);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        eyebrow="A HELPING HAND FOR YOUR FIELD"
        title="Agro Assistant"
        description={
          MOCK_MODE
            ? "Ask a question. Explore a little agricultural knowledge."
            : "Dialogflow is not connected. Questions are saved to your private history without an automated reply."
        }
        action={<Badge tone="neutral">DIALOGFLOW NOT CONNECTED</Badge>}
      />
      <div className="chat-layout">
        <Card className="chat-history">
          <Button onClick={() => setActive("")}>
            <Plus size={17} />
            New conversation
          </Button>
          <small>YOUR CONVERSATIONS</small>
          {conversations.map((c) => (
            <button
              key={c.id}
              className={active === c.id ? "active" : ""}
              onClick={() => setActive(c.id)}
            >
              <MessageSquare size={16} />
              <span>{c.title}</span>
            </button>
          ))}
          {!conversations.length && <p>Your conversations will appear here.</p>}
          <div className="chat-side-note">
            <Sprout />
            <strong>
              A little guidance.
              <br />A thoughtful next step.
            </strong>
            <p>
              Always consult a local agricultural expert for field-specific
              decisions.
            </p>
          </div>
        </Card>
        <Card className="chat-main">
          <header>
            <span className="assistant-avatar">
              <Sprout size={23} />
            </span>
            <div>
              <strong>Agro Assistant</strong>
              <small>
                <span className="status-dot" />{" "}
                {MOCK_MODE
                  ? "Demonstration guidance"
                  : "Dialogflow · Not Connected"}{" "}
                · {i18n.language === "ur" ? "اردو" : "English"}
              </small>
            </div>
            <Button
              variant="ghost"
              disabled={!conversation}
              onClick={() => setClear(true)}
            >
              <Trash2 size={17} />
              Clear conversation
            </Button>
          </header>
          {context && (
            <div className="chat-context">
              <Toggle
                label={`Include analysis context: ${context.prediction || "Awaiting inference"}`}
                description="Context sharing requires your consent and a connected assistant."
                checked={consent}
                onChange={setConsent}
              />
            </div>
          )}
          <div className="chat-messages">
            {!conversation?.messages.length && (
              <div className="chat-welcome">
                <span className="large-soft-icon">
                  <Sprout size={40} />
                </span>
                <h2>
                  A good question is
                  <br />
                  where understanding grows.
                </h2>
                <p>Ask about your soil, crops, weather or next steps.</p>
                <div className="chat-suggestions">
                  {suggestions.map((s) => (
                    <button key={s} onClick={() => send(s)}>
                      {s}
                      <ArrowUpRight size={15} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {conversation?.messages.map((m) => (
              <div className={`chat-message ${m.role}`} key={m.id}>
                {m.role === "assistant" && (
                  <span className="assistant-avatar">
                    <Leaf size={18} />
                  </span>
                )}
                <div>
                  <p>{m.text}</p>
                  {m.role === "assistant" && (
                    <div className="message-actions">
                      <button
                        aria-label="Copy response"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(m.text)
                            .then(() => toast("Response copied."))
                            .catch(() =>
                              toast(
                                "Clipboard unavailable. Select the response text to copy it.",
                              ),
                            )
                        }
                      >
                        <Copy size={14} />
                      </button>
                      {["up", "down"].map((v) => (
                        <button
                          key={v}
                          aria-label={`Thumbs ${v}`}
                          className={m.vote === v ? "selected" : ""}
                          onClick={() => {
                            if (conversation)
                              save({
                                ...conversation,
                                messages: conversation.messages.map((a) =>
                                  a.id === m.id ? { ...a, vote: v } : a,
                                ),
                              });
                            toast("Response feedback saved.");
                          }}
                        >
                          {v === "up" ? (
                            <ThumbsUp size={14} />
                          ) : (
                            <ThumbsDown size={14} />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="typing">
                <span />
                <span />
                <span />{" "}
                {MOCK_MODE
                  ? "Agro Assistant is preparing a demo response…"
                  : "Saving your question…"}
              </div>
            )}
            <div ref={end} />
          </div>
          {error && (
            <Notice tone="error">
              {error}
              <Button variant="ghost" onClick={() => send()}>
                Retry message
              </Button>
            </Notice>
          )}
          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              aria-label="Message Agro Assistant"
              placeholder={
                i18n.language === "ur"
                  ? "اپنا سوال لکھیں…"
                  : "What’s on your mind about your farm?"
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
            />
            <Button aria-label="Send message" disabled={!text.trim() || busy}>
              <Send size={18} />
            </Button>
          </form>
          <small className="chat-disclaimer">
            Confirm important decisions with an agricultural expert.
          </small>
        </Card>
      </div>
      <Confirm
        open={clear}
        title="Clear this conversation?"
        description="This conversation will be archived from your history."
        onClose={() => setClear(false)}
        onConfirm={async () => {
          {
            if (
              !(await commit(
                "conversations",
                db.conversations().filter((c) => c.id !== active),
              ))
            )
              return;
          }
          setActive("");
        }}
      />
    </>
  );
}
