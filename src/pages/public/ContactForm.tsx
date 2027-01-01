import { request } from "../../services/api";
import { json } from "../../services/workspace";
import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, LoaderCircle } from "lucide-react";
import { Button, Field } from "../../components/ui";

export default function ContactForm() {
  const pending = useRef(false);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const name = value("name"),
      email = value("email"),
      phone = value("phone");
    const subject = value("subject"),
      message = value("message");
    if (data.has("contact_check"))
      return setError("Unable to submit this form.");
    if (name.length < 2 || !subject || message.length < 10)
      return setError(
        "Enter your name, a subject and a message of at least 10 characters.",
      );
    if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))
      return setError("Please enter a valid email.");
    if (!/^\+?\d{7,15}$/.test(phone.replace(/[\s().-]/g, "")))
      return setError("Enter a phone number with 7 to 15 digits.");

    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await request<{ delivery: string; id: string }>(
        "/contact",
        json("POST", { name, email, phone, subject, message }),
      );
      if (!result.id) throw new Error("Unable to confirm submission.");
      setReference(result.id);
      setDelivery(result.delivery);
      form.reset();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  if (delivery)
    return (
      <div className="empty" role="status">
        <Check size={40} />
        <h3>Application saved.</h3>
        <p>The team can read it in the dashboard.</p>
        <small>Reference {reference}</small>
        <p>
          {delivery === "accepted"
            ? "The email service accepted the notification."
            : delivery === "unconfigured"
              ? "Email notifications are not configured."
              : delivery === "failed"
                ? "Email notification failed."
                : delivery === "unknown"
                  ? "Email acceptance could not be confirmed. Your message is saved."
                  : "Email status pending."}
        </p>
        <Button onClick={() => setDelivery("")}>Write another message</Button>
      </div>
    );

  return (
    <form
      className="form-stack"
      onSubmit={submit}
      aria-busy={busy}
      onInput={() => setError("")}
    >
      <input
        hidden
        type="checkbox"
        name="contact_check"
        autoComplete="off"
        tabIndex={-1}
        aria-hidden="true"
      />
      <Field
        label="Full name"
        name="name"
        autoComplete="name"
        required
        minLength={2}
        maxLength={100}
        readOnly={busy}
      />
      <Field
        label="Email address"
        type="email"
        dir="ltr"
        name="email"
        autoComplete="email"
        required
        maxLength={254}
        readOnly={busy}
      />
      <Field
        label="Phone number"
        type="tel"
        dir="ltr"
        name="phone"
        autoComplete="tel"
        required
        maxLength={30}
        readOnly={busy}
      />
      <Field
        label="Subject"
        name="subject"
        required
        maxLength={160}
        readOnly={busy}
      />
      <Field label="Message" required>
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={5}
          readOnly={busy}
        />
      </Field>
      {error && (
        <p role="alert" className="contact-error">
          {error}
        </p>
      )}
      <Button disabled={busy} type="submit">
        {busy ? "Sending…" : "Submit Application"}
        {busy ? (
          <LoaderCircle className="animate-spin" size={17} />
        ) : (
          <ArrowUpRight size={17} />
        )}
      </Button>
    </form>
  );
}
