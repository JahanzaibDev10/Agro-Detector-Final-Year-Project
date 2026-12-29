import { useRef, useState, type FormEvent } from "react";
import emailjs from "@emailjs/browser";
import { ArrowUpRight, Check, LoaderCircle } from "lucide-react";
import { Button, Field } from "../../components/ui";

export default function ContactForm() {
  const service = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim();
  const template = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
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

    if (!service || !template || !publicKey)
      return setError("Email service is unavailable. Please try again later.");

    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await emailjs.send(
        service,
        template,
        {
          from_name: name,
          from_email: email,
          reply_to: email,
          phone,
          subject,
          message,
          submitted_at: new Date().toISOString(),
        },
        { publicKey, limitRate: { id: "agro-contact", throttle: 15000 } },
      );
      if (response.status !== 200) throw response;
      form.reset();
      setSent(true);
    } catch (failure) {
      setError(
        (failure as { status?: number })?.status === 429
          ? "Please wait before sending another message."
          : "Your message could not be sent. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div className="empty" role="status">
        <Check size={40} />
        <h3>Your message has been sent.</h3>
        <Button onClick={() => setSent(false)}>Write another message</Button>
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
