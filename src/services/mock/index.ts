import type {
  Analysis,
  User,
  Farm,
  DatasetImage,
  Model,
  Knowledge,
  Feedback,
  Audit,
  Recommendation,
  Conversation,
  QueueItem,
  Alert,
} from "../../types";
import {
  users,
  models,
  dataset,
  knowledge,
  alerts,
  photos,
  soilClasses,
  diseaseClasses,
} from "../../data/seed";
import { read, write, uid, delay } from "../storage";
import { adapter, MOCK_MODE } from "../api";
import { imageMultipart } from "../contracts";
export const db = {
  users: () => read<User[]>("users", users),
  models: () => read<Model[]>("models", models),
  dataset: () => read<DatasetImage[]>("dataset", dataset),
  knowledge: () => read<Knowledge[]>("knowledge", knowledge),
  feedback: () => read<Feedback[]>("feedback", []),
  audit: () => read<Audit[]>("audit", []),
  history: () => read<Analysis[]>("history", []),
  recommendations: () => read<Recommendation[]>("recommendations", []),
  conversations: () => read<Conversation[]>("conversations", []),
  queue: () => read<QueueItem[]>("queue", []),
  farm: (owner: string) =>
    read<Farm>(`farm:${owner}`, {
      name:
        read<User[]>("users", users).find((u) => u.id === owner)?.name || "",
      district:
        read<User[]>("users", users).find((u) => u.id === owner)?.district ||
        "Bahawalpur",
      tehsil: "Bahawalpur City",
      village: "",
      gps: "",
      acres: owner === "farmer-demo" ? "12.5" : "",
      crop: "Cotton",
      language: "English",
    }),
  alerts: (owner: string) => read<Alert[]>(`alerts:${owner}`, alerts),
};
export function audit(action: string, target: string) {
  write("audit", [
    {
      id: uid(),
      admin: "Project Administrator",
      action,
      target,
      date: new Date().toISOString(),
    },
    ...db.audit(),
  ]);
}
// Passwords exist in memory only and disappear on reload. Never serialize this map.
const sessionPasswords = new Map<string, string>();
export const authService = {
  login: (identifier: string, password: string, admin = false) =>
    adapter(
      "/auth/login",
      async () => {
        await delay();
        const user = db
          .users()
          .find(
            (u) =>
              (u.email === identifier || u.mobile === identifier) &&
              u.role === (admin ? "admin" : "farmer"),
          );
        const expected = user
          ? sessionPasswords.get(user.id) ||
            (admin ? "Admin123!" : "Farmer123!")
          : null;
        if (!user || password !== expected)
          throw new Error(
            "Invalid credentials. Use the labelled demo account.",
          );
        if (user.status === "Suspended")
          throw new Error("This account is suspended. Contact support.");
        return user;
      },
      { method: "POST", body: JSON.stringify({ identifier, password }) },
    ),
  register: (
    input: Omit<User, "id" | "status" | "created" | "role">,
    password?: string,
  ) =>
    adapter(
      "/auth/register",
      async () => {
        await delay();
        if (
          db
            .users()
            .some((u) => u.email === input.email || u.mobile === input.mobile)
        )
          throw new Error(
            "An account with this email or mobile already exists.",
          );
        const user: User = {
          ...input,
          id: uid(),
          role: "farmer",
          status: "Active",
          created: new Date().toISOString(),
        };
        if (password) sessionPasswords.set(user.id, password);
        write("users", [...db.users(), user]);
        return user;
      },
      { method: "POST", body: JSON.stringify({ ...input, password }) },
    ),
  changePassword: async (id: string, password: string) => {
    await delay();
    if (!db.users().some((u) => u.id === id))
      throw new Error("Account not found.");
    sessionPasswords.set(id, password);
  },
  resetPassword: async (email: string, password: string) => {
    const user = db.users().find((u) => u.email === email);
    if (!user)
      throw new Error(
        "No local demonstration account matches this recovery email.",
      );
    await authService.changePassword(user.id, password);
  },
  logout: () =>
    adapter(
      "/auth/logout",
      async () => {
        await delay(100);
      },
      { method: "POST" },
    ),
};
export const analysisService = {
  list: (owner: string) =>
    adapter("/history", async () => {
      await delay(180);
      return db.history().filter((r) => r.owner === owner);
    }),
  analyze: (
    owner: string,
    type: "soil" | "leaf",
    image: string,
    manual?: string,
  ) =>
    adapter(
      `/analysis/${type}`,
      async () => {
        await delay(1600);
        const previous = db
          .history()
          .filter((r) => r.owner === owner && r.type === type).length;
        const prediction =
          manual ||
          (type === "soil"
            ? soilClasses[(previous + 2) % 3]
            : diseaseClasses[(previous + 1) % 4]);
        const record: Analysis = {
          id: uid(),
          owner,
          type,
          prediction,
          confidence: manual
            ? 100
            : previous % 4 === 3
              ? 54
              : 92.6 - (previous % 3) * 3.1,
          model: type === "soil" ? "soil-v1.2-demo" : "cotton-v1.0-demo",
          date: new Date().toISOString(),
          location: db.farm(owner).district,
          image,
          saved: true,
        };
        write("history", [record, ...db.history()]);
        return record;
      },
      {
        method: "POST",
        body: MOCK_MODE
          ? JSON.stringify({ image, manual })
          : imageMultipart(image, manual ? { manual } : {}),
      },
    ),
  remove: (owner: string, id: string) =>
    adapter(
      `/history/${id}`,
      async () => {
        await delay(100);
        write(
          "history",
          db.history().filter((r) => r.id !== id || r.owner !== owner),
        );
      },
      { method: "DELETE" },
    ),
};
export const profileService = {
  get: (owner: string) => adapter("/profile", async () => db.farm(owner)),
  save: (owner: string, farm: Farm) =>
    adapter(
      "/profile",
      async () => {
        await delay();
        return write(`farm:${owner}`, farm);
      },
      { method: "PUT", body: JSON.stringify(farm) },
    ),
};
export const weatherService = {
  get: (location: string) =>
    adapter(
      `/weather/current?location=${encodeURIComponent(location)}`,
      async () => {
        await delay(650);
        const data = {
          location,
          temp: 26,
          feels: 28,
          humidity: 64,
          wind: 12,
          rain: 0,
          condition: "Partly cloudy",
          updated: new Date().toISOString(),
        };
        write(`weather:${location}`, data);
        return data;
      },
    ),
};
export const dialogflowService = {
  send: (text: string, urdu: boolean, context?: string) =>
    adapter(
      "/chat/message",
      async () => {
        await delay(850);
        if (urdu)
          return "یہ ایک نمائشی جواب ہے۔ آبپاشی سے پہلے زمین کی نمی اور موسم کی پیش گوئی دیکھیں۔ کھاد اور بیماری کے علاج کے لیے مقامی زرعی ماہر سے مشورہ کریں۔";
        const lower = text.toLowerCase();
        const answer =
          lower.includes("fertil") || lower.includes("wheat")
            ? "Wheat needs balanced nitrogen, phosphorus and potassium. Use a laboratory soil test to guide nutrient decisions, add well-decomposed organic matter where suitable, and consult a local agronomist for application rates."
            : lower.includes("disease") || lower.includes("leaf")
              ? "Photograph a single cotton leaf in natural light, including both sides. Note curling, yellowing, spots and affected plants. A photograph alone cannot confirm a disease; ask a local extension specialist before treatment."
              : lower.includes("crop") || lower.includes("loam")
                ? "Loamy soil can suit wheat, cotton and maize, depending on season, drainage and irrigation. In Bahawalpur, consider wheat for Rabi and cotton for Kharif. Confirm your soil and water conditions before choosing."
                : "Before irrigating, check soil moisture below the surface, crop growth stage and the forecast. Avoid waterlogging and postpone watering when meaningful rainfall is expected.";
        return `Demonstration guidance${context ? ` · Context: ${context}` : ""}\n\n${answer}`;
      },
      {
        method: "POST",
        body: JSON.stringify({ text, language: urdu ? "ur" : "en", context }),
      },
    ),
};
export function saveRecommendation(
  owner: string,
  type: string,
  title: string,
  content: string,
) {
  const record: Recommendation = {
    id: uid(),
    owner,
    type,
    title,
    content,
    date: new Date().toISOString(),
  };
  write("recommendations", [record, ...db.recommendations()]);
  return record;
}
export function demoRecords(owner: string) {
  return [
    {
      id: "sample-soil",
      owner,
      type: "soil" as const,
      prediction: "Loamy",
      confidence: 92.6,
      model: "soil-v1.2-demo",
      date: "2026-12-28T08:40:00",
      location: "Bahawalpur",
      image: photos.soil,
      saved: false,
    },
    {
      id: "sample-leaf",
      owner,
      type: "leaf" as const,
      prediction: "Healthy",
      confidence: 94.1,
      model: "cotton-v1.0-demo",
      date: "2026-12-27T10:15:00",
      location: "Bahawalpur",
      image: photos.leaf,
      saved: false,
    },
  ];
}
