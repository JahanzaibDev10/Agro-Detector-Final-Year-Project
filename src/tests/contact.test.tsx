import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "../i18n";
import ContactForm from "../pages/public/ContactForm";

const fields = {
  name: "Demo Visitor",
  email: "visitor@example.test",
  phone: "+92 300 1234567",
  subject: "Field research",
  message: "Please share project information.",
};
const request = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("VITE_EMAILJS_SERVICE_ID", "test-service");
  vi.stubEnv("VITE_EMAILJS_TEMPLATE_ID", "test-template");
  vi.stubEnv("VITE_EMAILJS_PUBLIC_KEY", "test-key");
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  request.mockReset();
});
function fill(existing = false) {
  if (!existing) render(<ContactForm />);
  const form = document.querySelector("form")!;
  for (const [key, value] of Object.entries(fields)) {
    fireEvent.change(form.querySelector(`[name="${key}"]`)!, {
      target: { value },
    });
  }
  return form;
}
it("sends one EmailJS request, waits for acceptance and resets the form", async () => {
  const form = fill();
  let accept!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    accept = resolve;
  });
  request.mockReturnValueOnce(pending);
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(screen.getByRole("button")).toBeDisabled();
  expect(screen.queryByRole("status")).toBeNull();
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  const payload = JSON.parse(String(request.mock.calls[0][1]?.body));
  expect(payload).toMatchObject({
    service_id: "test-service",
    template_id: "test-template",
    user_id: "test-key",
    template_params: {
      from_name: fields.name,
      from_email: fields.email,
      phone: fields.phone,
      reply_to: fields.email,
      subject: fields.subject,
      message: fields.message,
      submitted_at: expect.stringMatching(/^\d{4}-.*T.*Z$/),
    },
  });
  accept(new Response("OK"));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Your message has been sent.",
  );
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByLabelText("Full name")).toHaveValue("");
  fireEvent.submit(fill(true));
  expect(await screen.findByRole("alert")).toHaveTextContent("Please wait");
  expect(request).toHaveBeenCalledTimes(1);
});
it("preserves the draft when EmailJS rejects the request", async () => {
  request.mockResolvedValueOnce(new Response("error", { status: 500 }));
  fireEvent.submit(fill());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "could not be sent",
  );
  expect(screen.getByLabelText("Message")).toHaveValue(fields.message);
  expect(screen.getByRole("button")).toBeEnabled();
});
it("keeps the application on the page when EmailJS is unavailable", () => {
  vi.stubEnv("VITE_EMAILJS_SERVICE_ID", "");
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  fill();
  fireEvent.click(screen.getByRole("button", { name: "Submit Application" }));
  expect(click).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
  expect(screen.getByLabelText("Message")).toHaveValue(fields.message);
  expect(screen.queryByRole("status")).toBeNull();
  expect(request).not.toHaveBeenCalled();
});
it("blocks automated checkbox submissions without an autofillable text trap", () => {
  const form = fill();
  expect(form.querySelector('[name="website"]')).toBeNull();
  fireEvent.click(form.querySelector('input[type="checkbox"]')!);
  fireEvent.submit(form);
  expect(screen.getByRole("alert")).toBeVisible();
  expect(request).not.toHaveBeenCalled();
});
it.each([
  ["name", "  "],
  ["email", "invalid@domain"],
  ["phone", "12345"],
  ["subject", "  "],
  ["message", "short"],
])("rejects invalid %s", (key, value) => {
  const form = fill();
  fireEvent.change(form.querySelector(`[name="${key}"]`)!, {
    target: { value },
  });
  fireEvent.submit(form);
  expect(screen.getByRole("alert")).toBeVisible();
  expect(request).not.toHaveBeenCalled();
});
