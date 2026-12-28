import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "../i18n";
import i18n from "../i18n";
import { AppProvider } from "../contexts/AppContext";
import Auth, { registrationSchema } from "../pages/auth/AuthPage";
import { Protected } from "../layouts/Layouts";
import { Language } from "../components/ui";
import { authService, analysisService, db } from "../services/mock";
import { write } from "../services/storage";
import { validateImage } from "../utils/files";
import { filterHistory } from "../pages/farmer/History";
import { setUserStatus } from "../pages/admin/Users";
function Wrapper({
  children,
  route = "/login",
}: {
  children: React.ReactNode;
  route?: string;
}) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[route]}>
        <AppProvider>{children}</AppProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  i18n.changeLanguage("en");
});
describe("Authentication and validation", () => {
  it("shows required login validation and does not submit empty credentials", async () => {
    render(
      <Wrapper>
        <Auth />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Login" }));
    expect((await screen.findAllByRole("alert")).length).toBe(2);
  });
  it("rejects invalid Pakistani mobile, weak password and mismatched confirmation", () => {
    const input = {
      name: "Farmer",
      email: "farmer@example.test",
      mobile: "12345",
      password: "weak",
      confirm: "other",
      district: "Bahawalpur",
      language: "English",
      consent: true,
    };
    const result = registrationSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues.map((e) => e.path[0])).toEqual(
        expect.arrayContaining(["mobile", "password", "confirm"]),
      );
  });
  it("accepts a valid Pakistani registration and never persists a password", async () => {
    const input = {
      name: "New Farmer",
      email: "new@example.test",
      mobile: "+923001234567",
      password: "Strong123!",
      confirm: "Strong123!",
      district: "Bahawalpur",
      language: "Urdu",
      consent: true,
    };
    expect(registrationSchema.safeParse(input).success).toBe(true);
    await authService.register({
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      district: input.district,
    });
    expect(localStorage.getItem("agro:users")).not.toContain("Strong123!");
    expect(db.users().find((u) => u.email === input.email)?.role).toBe(
      "farmer",
    );
  });
  it("validates farmer and admin demo credentials and rejects invalid credentials", async () => {
    expect(
      (await authService.login("farmer@agrodetector.demo", "Farmer123!")).role,
    ).toBe("farmer");
    expect(
      (await authService.login("admin@agrodetector.demo", "Admin123!", true))
        .role,
    ).toBe("admin");
    await expect(
      authService.login("farmer@agrodetector.demo", "wrong"),
    ).rejects.toThrow("Invalid credentials");
  });
  it("redirects a guest from protected farmer routes to login", async () => {
    render(
      <Wrapper route="/farmer/dashboard">
        <Routes>
          <Route element={<Protected />}>
            <Route
              path="/farmer/dashboard"
              element={<div>Protected dashboard</div>}
            />
          </Route>
          <Route path="/login" element={<div>Login destination</div>} />
        </Routes>
      </Wrapper>,
    );
    expect(await screen.findByText("Login destination")).toBeInTheDocument();
    expect(screen.queryByText("Protected dashboard")).not.toBeInTheDocument();
  });
  it("prevents a farmer from accessing administrator pages", async () => {
    write("session", "farmer-demo");
    render(
      <Wrapper route="/admin/users">
        <Routes>
          <Route element={<Protected admin />}>
            <Route
              path="/admin/users"
              element={<div>Private admin users</div>}
            />
          </Route>
          <Route
            path="/farmer/dashboard"
            element={<div>Farmer destination</div>}
          />
        </Routes>
      </Wrapper>,
    );
    expect(await screen.findByText("Farmer destination")).toBeInTheDocument();
  });
});
describe("Image analysis and history", () => {
  it("rejects unsupported image types and files over 10 MB", () => {
    expect(
      validateImage(new File(["text"], "bad.txt", { type: "text/plain" })),
    ).toContain("JPG");
    expect(
      validateImage(
        new File([new Uint8Array(11 * 1024 * 1024)], "large.jpg", {
          type: "image/jpeg",
        }),
      ),
    ).toContain("10 MB");
    expect(
      validateImage(new File(["x"], "good.png", { type: "image/png" })),
    ).toBe("");
  });
  it("completes a soil workflow, persists the result, isolates owners and deletes it", async () => {
    const result = await analysisService.analyze(
      "farmer-demo",
      "soil",
      "data:image/jpeg;base64,dGVzdA==",
    );
    expect(result.prediction).toBe("Loamy");
    expect(result.model).toContain("demo");
    expect(await analysisService.list("farmer-demo")).toHaveLength(1);
    expect(await analysisService.list("another-farmer")).toHaveLength(0);
    await analysisService.remove("another-farmer", result.id);
    expect(db.history()).toHaveLength(1);
    await analysisService.remove("farmer-demo", result.id);
    expect(db.history()).toHaveLength(0);
  });
  it("completes a cotton disease workflow and saves a configurable class", async () => {
    const result = await analysisService.analyze(
      "farmer-demo",
      "leaf",
      "data:image/jpeg;base64,dGVzdA==",
    );
    expect(result.prediction).toBe("Cotton Leaf Curl Disease");
    expect(result.type).toBe("leaf");
    expect(db.history()[0].id).toBe(result.id);
  });
  it("filters history by search, type and date range", () => {
    const records = [
      { prediction: "Loamy", type: "soil", date: "2026-12-10" },
      { prediction: "Healthy", type: "leaf", date: "2026-12-11" },
      { prediction: "Clay", type: "soil", date: "2026-12-20" },
    ];
    expect(filterHistory(records, "loam", "All", "", "")).toHaveLength(1);
    expect(
      filterHistory(records, "", "soil", "2026-12-15", "2026-12-31"),
    ).toEqual([records[2]]);
    expect(filterHistory(records, "", "leaf", "", "2026-12-10")).toHaveLength(
      0,
    );
  });
});
describe("Preferences and administrative state", () => {
  it("switches English/Urdu, persists language and applies RTL", async () => {
    render(
      <Wrapper>
        <Language />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change language" }));
    await waitFor(() => expect(document.documentElement.dir).toBe("rtl"));
    expect(i18n.t("Dashboard")).toBe("ڈیش بورڈ");
    expect(localStorage.getItem("agro:language")).toBe("ur");
  });
  it("changes farmer status, blocks suspended login and records an audit event", async () => {
    setUserStatus("farmer-demo", "Suspended");
    expect(db.users().find((u) => u.id === "farmer-demo")?.status).toBe(
      "Suspended",
    );
    expect(db.audit()[0].action).toBe("Suspended farmer account");
    await expect(
      authService.login("farmer@agrodetector.demo", "Farmer123!"),
    ).rejects.toThrow("suspended");
    setUserStatus("farmer-demo", "Active");
    expect(
      (await authService.login("farmer@agrodetector.demo", "Farmer123!"))
        .status,
    ).toBe("Active");
  });
});
