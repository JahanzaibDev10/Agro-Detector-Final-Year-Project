import { useQuery } from "@tanstack/react-query";
import { Card, Button } from "./ui";
import { collect } from "../services/workspace";
import type { Knowledge } from "../types";
type Disease = {
  id: string;
  name: string;
  symptoms: string;
  prevention: string;
  treatment: string;
  source: string;
};

export function DiseaseGuide() {
  const query = useQuery({
    queryKey: ["diseases"],
    queryFn: () => collect<Disease>("/diseases"),
    staleTime: 60000,
  });
  return (
    <Card>
      <h2>Cotton disease reference</h2>
      {query.isPending ? (
        <p>Loading…</p>
      ) : query.isError ? (
        <Button onClick={() => query.refetch()}>
          Retry loading references
        </Button>
      ) : !query.data.length ? (
        <p>No disease references available.</p>
      ) : (
        query.data.map((d) => (
          <details key={d.id}>
            <summary>{d.name}</summary>
            <p>{d.symptoms}</p>
            {d.prevention && <p>{d.prevention}</p>}
            <p>{d.treatment}</p>
            {d.source.startsWith("https://") ? (
              <a href={d.source} rel="noopener noreferrer" target="_blank">
                Reference source ↗
              </a>
            ) : (
              <small>{d.source}</small>
            )}
          </details>
        ))
      )}
    </Card>
  );
}

export function PublishedGuidance() {
  const query = useQuery({
    queryKey: ["published-guidance"],
    queryFn: () => collect<Knowledge>("/knowledge-base"),
  });
  return (
    <Card>
      <h2>Reviewed guidance</h2>
      {query.isPending ? (
        <p>Loading…</p>
      ) : query.isError ? (
        <Button onClick={() => query.refetch()}>Retry loading guidance</Button>
      ) : !query.data.length ? (
        <p>No published guidance yet.</p>
      ) : (
        query.data.map((k) => (
          <details key={k.id}>
            <summary>
              {k.title} · {k.language}
            </summary>
            <p>{k.content}</p>
            <small>
              {k.source} · {k.reviewer}
            </small>
          </details>
        ))
      )}
    </Card>
  );
}
