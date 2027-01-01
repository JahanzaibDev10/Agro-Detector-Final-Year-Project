import * as fixture from "./mock";
import { MOCK_MODE, request } from "./api";
import {
  capture,
  collect,
  commit,
  json,
  readCache,
  removeDetection,
  saveFarm,
} from "./workspace";
import type {
  User,
  Analysis,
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
} from "../types";

const rows =
  <T>(key: string) =>
  () =>
    readCache<T[]>(key, []);
export const db = MOCK_MODE
  ? fixture.db
  : {
      users: rows<User>("users"),
      models: rows<Model>("models"),
      dataset: rows<DatasetImage>("dataset"),
      knowledge: rows<Knowledge>("knowledge"),
      feedback: rows<Feedback>("feedback"),
      audit: rows<Audit>("audit"),
      history: rows<Analysis>("history"),
      recommendations: rows<Recommendation>("recommendations"),
      conversations: rows<Conversation>("conversations"),
      queue: rows<QueueItem>("queue"),
      farm: (id: string) =>
        readCache<Farm>("farm:" + id, {
          name: "",
          district: "",
          tehsil: "",
          village: "",
          gps: "",
          acres: "",
          crop: "",
          language: "English",
        }),
      alerts: (id: string) => readCache<Alert[]>("alerts:" + id, []),
    };
// Live audit entries are recorded by the API with the authenticated actor.
export const audit = MOCK_MODE
  ? fixture.audit
  : (_action: string, _target: string) => {};
export const demoRecords = MOCK_MODE
  ? fixture.demoRecords
  : (_owner: string) => [];
export const authService = MOCK_MODE
  ? fixture.authService
  : {
      login: (
        identifier: string,
        password: string,
        admin = false,
        remember = false,
      ) =>
        request<User>(
          "/auth/login",
          json("POST", { identifier, password, admin, remember }),
        ),
      register: (
        data: Pick<User, "name" | "email" | "district" | "mobile">,
        password: string,
      ) => request<User>("/auth/register", json("POST", { ...data, password })),
      logout: () => request<void>("/auth/logout", json("POST")),
      changePassword: (_id: string, password: string, current_password = "") =>
        request<void>(
          "/users/me/password",
          json("PUT", { password, current_password }),
        ),
      resetPassword: (token: string, password: string) =>
        request<void>(
          "/auth/reset-password",
          json("POST", { token, password }),
        ),
    };
export const analysisService = MOCK_MODE
  ? fixture.analysisService
  : {
      list: (_owner: string) => collect<Analysis>("/detections"),
      analyze: (
        _owner: string,
        type: "soil" | "leaf",
        image: string,
        manual?: string,
      ) => capture(type, image, manual),
      remove: (_owner: string, id: string) => removeDetection(id),
    };
export const profileService = MOCK_MODE
  ? fixture.profileService
  : {
      get: (_owner: string) => request<Farm>("/profile"),
      save: (_owner: string, farm: Farm) => saveFarm(farm),
    };
export const weatherService = MOCK_MODE
  ? fixture.weatherService
  : {
      get: async (_location: string): Promise<never> => {
        throw new Error("OpenWeatherMap is not connected.");
      },
    };
export const dialogflowService = MOCK_MODE
  ? fixture.dialogflowService
  : {
      send: async (
        _text: string,
        _urdu: boolean,
        _context?: string,
      ): Promise<never> => {
        throw new Error("Dialogflow is not connected.");
      },
    };
export const saveRecommendation = MOCK_MODE
  ? fixture.saveRecommendation
  : async (owner: string, type: string, title: string, content: string) =>
      commit("recommendations", [
        {
          id: crypto.randomUUID(),
          owner,
          type,
          title,
          content,
          date: new Date().toISOString(),
        },
        ...db.recommendations(),
      ]);
