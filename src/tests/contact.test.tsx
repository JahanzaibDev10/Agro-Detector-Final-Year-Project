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
it("sends one API request, waits for acceptance and resets the form", async () => {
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
  expect(payload).toEqual(fields);
  expect(request.mock.calls[0][0]).toMatch(/\/api\/contact$/);
  accept(Response.json({ id: "saved", delivery: "accepted" }, { status: 201 }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "email service accepted",
  );
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByLabelText("Full name")).toHaveValue("");
});
it("preserves the draft when storage fails", async () => {
  request.mockResolvedValueOnce(
    Response.json({ detail: "Unable to save" }, { status: 503 }),
  );
  fireEvent.submit(fill());
  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save");
  expect(screen.getByLabelText("Message")).toHaveValue(fields.message);
  expect(screen.getByRole("button")).toBeEnabled();
});
it("confirms storage separately when email fails", async () => {
  request.mockResolvedValueOnce(
    Response.json({ id: "saved", delivery: "failed" }, { status: 201 }),
  );
  fireEvent.submit(fill());
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Application saved.",
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Email notification failed.",
  );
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
