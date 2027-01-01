import { useQuery } from "@tanstack/react-query";
import { request } from "../services/api";
import { Badge, Button, Card, PageTitle } from "./ui";

type Health = {
  database: { status: string; latency_ms: number; checked_at: string };
  backend: { status: string; checked_at: string };
  weather: string;
  chatbot: string;
  inference: string;
};
export function Health({ compact = false }: { compact?: boolean }) {
  const check = useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      const before = performance.now();
      const result = await request<Health>("/health/services", {}, 0);
      return { ...result, roundTrip: Math.round(performance.now() - before) };
    },
    refetchInterval: 30000,
    retry: false,
  });
  const data = check.isError ? undefined : check.data;
  const unavailable = check.isLoading ? "Checking…" : "Service unavailable";
  const rows = [
    ["Frontend application", "Available", "React"],
    [
      "Backend API",
      data?.backend.status || unavailable,
      data
        ? "FastAPI · " + data.roundTrip + " ms (including database check)"
        : "FastAPI",
    ],
    [
      "Database connection",
      data?.database.status || unavailable,
      data && data.database.status !== "Configuration required"
        ? "MongoDB · " + data.database.latency_ms + " ms"
        : "MongoDB",
    ],
    [
      "Model inference service",
      data?.inference || "Not Connected",
      "TensorFlow CNN",
    ],
    ["Weather API", data?.weather || "Not Connected", "OpenWeatherMap"],
    ["Chatbot service", data?.chatbot || "Not Connected", "Dialogflow"],
  ];
  const badge = (v: string) => (
    <Badge tone={v === "Connected" || v === "Available" ? "green" : "amber"}>
      {v}
    </Badge>
  );
  if (compact)
    return (
      <>
        {rows.slice(1, 4).map(([name, status]) => (
          <div key={name} className="detail-row">
            <span>{name}</span>
            {badge(status)}
          </div>
        ))}
      </>
    );
  return (
    <>
      <PageTitle
        title="System Health"
        eyebrow="PLATFORM OPERATIONS"
        description="Checks run every 30 seconds."
        action={
          <Button disabled={check.isFetching} onClick={() => check.refetch()}>
            {check.isFetching ? "Checking…" : "Refresh health check"}
          </Button>
        }
      />
      <div className="three-grid">
        {rows.map(([name, status, info]) => (
          <Card key={name}>
            <h3>{name}</h3>
            {badge(status)}
            <p>{info}</p>
          </Card>
        ))}
      </div>
      <p>
        Last check ·{" "}
        {check.isFetching ||
        !Math.max(check.dataUpdatedAt, check.errorUpdatedAt)
          ? "Checking…"
          : new Date(
              check.errorUpdatedAt > check.dataUpdatedAt
                ? check.errorUpdatedAt
                : check.dataUpdatedAt,
            ).toLocaleString()}
      </p>
    </>
  );
}
