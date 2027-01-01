import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Sun,
  CloudSun,
  CloudRain,
  Wind,
  Droplets,
  RefreshCw,
  MapPin,
  Bell,
  Check,
  VolumeX,
  AlertTriangle,
  Snowflake,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Button,
  Badge,
  Select,
  Notice,
  Go,
  Skeleton,
  Empty,
} from "../../components/ui";
import { TrendChart } from "../../components/Charts";
import { weatherService, db } from "../../services/data";
import { read, write } from "../../services/storage";
import { useApp } from "../../contexts/AppContext";
export function Weather() {
  const { user, online } = useApp();
  const { t } = useTranslation();
  const [location, setLocation] = useState(db.farm(user!.id).district);
  const [simulate, setSimulate] = useState("Normal");
  const query = useQuery({
    queryKey: ["weather", location, simulate],
    queryFn: async () => {
      if (simulate === "Timeout")
        throw new Error("Request timed out. Retry or use the cached forecast.");
      return weatherService.get(location);
    },
    enabled: MOCK_MODE && online && simulate !== "Offline preview",
    retry: 1,
    staleTime: 300000,
  });
  if (!MOCK_MODE)
    return (
      <>
        <PageTitle
          title="Weather"
          eyebrow="FIELD CONDITIONS"
          description="OpenWeatherMap · Not Connected"
        />
        <Card>
          <Select
            label="Location"
            value={location}
            onChange={setLocation}
            options={[
              ...new Set([
                db.farm(user!.id).district,
                "Bahawalpur",
                "Multan",
                "Lahore",
              ]),
            ]}
          />
          <p>No live conditions or forecast are available for {location}.</p>
          <Go to="/farmer/alerts">Alerts</Go>
        </Card>
      </>
    );
  const cached = read<Awaited<ReturnType<typeof weatherService.get>> | null>(
    `weather:${location}`,
    null,
  );
  const data = query.data || cached;
  const offline = !online || simulate === "Offline preview";
  return (
    <>
      <PageTitle
        eyebrow="KEEP AN EYE ON THE SKY"
        title="Weather"
        description="A clearer outlook for your next day in the field."
        action={
          <Button
            variant="outline"
            disabled={query.isFetching || offline}
            onClick={() => query.refetch()}
          >
            <RefreshCw size={16} className={query.isFetching ? "spin" : ""} />
            Refresh
          </Button>
        }
      />
      <div className="filter-bar">
        <Select
          label="Location"
          value={location}
          onChange={setLocation}
          options={[
            ...new Set([
              db.farm(user!.id).district,
              "Bahawalpur",
              "Multan",
              "Lahore",
            ]),
          ]}
        />
        <Select
          label="Demo connection state"
          value={simulate}
          onChange={setSimulate}
          options={["Normal", "Timeout", "Offline preview"]}
        />
        <Badge tone="amber">SIMULATED WEATHER · NOT A LIVE FORECAST</Badge>
      </div>
      {query.isLoading && !cached ? (
        <Skeleton />
      ) : (
        <>
          {(offline || query.isError) && (
            <Notice tone="warning">
              {query.isError ? "Weather request timed out." : "Offline mode."}{" "}
              {cached
                ? `Showing cached data from ${new Date(cached.updated).toLocaleString()}.`
                : "No cached weather is available for this location."}{" "}
              <Button
                variant="ghost"
                onClick={() => {
                  setSimulate("Normal");
                  query.refetch();
                }}
              >
                Retry
              </Button>
            </Notice>
          )}
          {data && (
            <>
              <div className="weather-page-top">
                <Card className="weather-current">
                  <div>
                    <MapPin size={17} /> {data.location}, Punjab{" "}
                    <Badge>DEMO</Badge>
                  </div>
                  <div className="weather-current-main">
                    <CloudSun size={115} strokeWidth={1} />
                    <div>
                      <strong>
                        {data.temp}°<small>C</small>
                      </strong>
                      <p>{data.condition}</p>
                    </div>
                  </div>
                  <p>
                    Feels like {data.feels}°C · Last updated{" "}
                    {new Date(data.updated).toLocaleTimeString()}
                  </p>
                  <div className="weather-metrics">
                    <div>
                      <Droplets />
                      <strong>{data.humidity}%</strong>
                      <span>Humidity</span>
                    </div>
                    <div>
                      <Wind />
                      <strong>
                        {data.wind}
                        <small>km/h</small>
                      </strong>
                      <span>Wind</span>
                    </div>
                    <div>
                      <CloudRain />
                      <strong>
                        {data.rain}
                        <small>mm</small>
                      </strong>
                      <span>Rainfall</span>
                    </div>
                  </div>
                </Card>
                <Card>
                  <h2>Five days, a little perspective.</h2>
                  <div className="forecast">
                    {["Today", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
                      <div key={d}>
                        <strong>{d}</strong>
                        {i === 3 ? (
                          <CloudRain />
                        ) : i % 2 ? (
                          <Sun />
                        ) : (
                          <CloudSun />
                        )}
                        <h3>
                          {[26, 28, 27, 25, 26][i]}°{" "}
                          <small>{[15, 16, 15, 14, 15][i]}°</small>
                        </h3>
                        <span>{[10, 5, 15, 35, 20][i]}% rain</span>
                      </div>
                    ))}
                  </div>
                  <Notice>
                    Illustrative forecast. Review a live weather service before
                    important field work.
                  </Notice>
                </Card>
              </div>
              <div className="two-grid">
                <Card>
                  <h3>Temperature trend · °C</h3>
                  <TrendChart weather />
                </Card>
                <Card>
                  <h3>Rain probability · %</h3>
                  <TrendChart weather bar />
                </Card>
              </div>
              <div className="three-grid">
                <Card>
                  <Sun />
                  <h3>Field work window</h3>
                  <p>
                    Plan physical work for cooler hours and keep drinking water
                    available.
                  </p>
                </Card>
                <Card>
                  <Droplets />
                  <h3>Before you irrigate</h3>
                  <p>Check root-zone moisture and a live rainfall forecast.</p>
                  <Link to="/farmer/irrigation" className="text-link">
                    Review irrigation →
                  </Link>
                </Card>
                <Card>
                  <Wind />
                  <h3>Wind considerations</h3>
                  <p>
                    Avoid spraying in strong winds. Secure young plants and
                    protective covers.
                  </p>
                  <Link to="/farmer/alerts" className="text-link">
                    View weather alerts →
                  </Link>
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
export function Alerts({ notifications = false }: { notifications?: boolean }) {
  const { user, toast } = useApp();
  const { t } = useTranslation();
  const [severity, setSeverity] = useState("All");
  const [status, setStatus] = useState("All");
  const all = db.alerts(user!.id);
  const list = all.filter(
    (a) =>
      (severity === "All" || a.severity === severity) &&
      (status === "All" ||
        (status === "Unread" && !a.read) ||
        (status === "Muted" && a.muted)),
  );
  const update = (id: string, change: object) =>
    commit(
      `alerts:${user!.id}`,
      all.map((a) => (a.id === id ? { ...a, ...change } : a)),
    );
  return (
    <>
      <PageTitle
        eyebrow="A LITTLE AWARENESS GOES A LONG WAY"
        title={notifications ? "Notifications" : "Alerts"}
        description="Practical reminders and weather-related guidance for your field."
        action={
          <Go outline to="/farmer/settings">
            Notification preferences
          </Go>
        }
      />
      <Notice>
        Account notifications do not replace official weather warnings. Check
        local forecasts and official advisories.
      </Notice>
      <div className="filter-bar">
        <Select
          label="Severity"
          options={["All", "High", "Medium", "Low"]}
          value={severity}
          onChange={setSeverity}
        />
        <Select
          label="Status"
          options={["All", "Unread", "Muted"]}
          value={status}
          onChange={setStatus}
        />
        <Button
          variant="outline"
          onClick={async () => {
            {
              if (
                !(await commit(
                  `alerts:${user!.id}`,
                  all.map((a) => ({ ...a, read: true })),
                ))
              )
                return;
            }
            toast("All alerts marked as read.");
          }}
        >
          <Check size={16} />
          Mark all as read
        </Button>
      </div>
      <div className="alerts-list">
        {list.map((a, i) => (
          <Card key={a.id} className={`full-alert ${a.read ? "read" : ""}`}>
            <span
              className={`alert-icon ${a.severity === "High" ? "amber" : "green"}`}
            >
              {i % 3 === 0 ? <Sun /> : i % 3 === 1 ? <Droplets /> : <Wind />}
            </span>
            <div>
              <div className="alert-heading">
                <h3>{t(a.title)}</h3>
                <Badge tone={a.severity === "High" ? "amber" : "green"}>
                  {a.severity === "High" ? "⚠ " : ""}
                  {t(a.severity)}
                </Badge>
                {!a.read && <Badge tone="blue">Unread</Badge>}
                {a.muted && <Badge tone="neutral">Muted</Badge>}
              </div>
              <p>{t(a.action)}</p>
              <small>{new Date(a.date).toLocaleString()}</small>
              <div className="button-row">
                <Button
                  variant="ghost"
                  disabled={a.read}
                  onClick={() => update(a.id, { read: true })}
                >
                  <Check size={15} />
                  {t("Mark as read")}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => update(a.id, { muted: !a.muted })}
                >
                  <VolumeX size={15} />
                  {t(a.muted ? "Unmute" : "Mute")}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {!list.length && (
        <Empty
          title="You’re all caught up."
          description="No alerts match these filters."
        />
      )}
    </>
  );
}
