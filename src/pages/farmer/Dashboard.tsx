import { MOCK_MODE } from "../../services/api";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Sprout,
  ArrowUpRight,
  ArrowRight,
  MapPin,
  CloudSun,
  Wind,
  Droplets,
  Sun,
  Leaf,
  ScanLine,
  FlaskConical,
  MessageSquare,
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "../../contexts/AppContext";
import { db, demoRecords } from "../../services/data";
import { photos } from "../../data/seed";
import {
  PageTitle,
  Button,
  Go,
  Card,
  Stat,
  Badge,
  SectionTitle,
} from "../../components/ui";
import { TrendChart } from "../../components/Charts";
export default function Dashboard() {
  const { user } = useApp();
  const { t } = useTranslation();
  const farm = db.farm(user!.id);
  const actual = db.history().filter((r) => r.owner === user!.id);
  const history = !MOCK_MODE || actual.length ? actual : demoRecords(user!.id);
  const completion = Math.round(
    ([
      farm.name,
      farm.district,
      farm.tehsil,
      farm.village,
      farm.acres,
      farm.crop,
    ].filter(Boolean).length /
      6) *
      100,
  );
  return (
    <>
      <PageTitle
        eyebrow={`${t("Good morning")}, ${user!.name.split(" ")[0]} ☀`}
        title="Your farm, at a glance."
        description="A little insight. A healthier harvest."
        action={
          <div className="heading-actions">
            <span className="date-label">
              <CalendarDays size={15} /> {new Date().toLocaleDateString()}
            </span>
            <Go to="/farmer/soil-analysis">
              <ScanLine size={16} />
              {t("New analysis")}
              <ArrowUpRight size={16} />
            </Go>
          </div>
        }
      />
      <div className="dashboard-top">
        <section className="farm-hero">
          <img src={photos.field} alt="A broad view across green farm fields" />
          <div className="farm-hero-overlay" />
          <div className="farm-hero-top">
            <Badge>
              <span className="status-dot" /> {t("Farm overview")}
            </Badge>
            <Link to="/farmer/profile" aria-label="View farm profile">
              <ArrowUpRight size={20} />
            </Link>
          </div>
          <div className="farm-hero-content">
            <span>
              <MapPin size={14} /> {farm.village ? `${farm.village}, ` : ""}
              {farm.district}, Punjab
            </span>
            <h2>
              A good day
              <br />
              to keep growing.
            </h2>
            <div className="farm-hero-details">
              <div>
                <small>YOUR LAND</small>
                <strong>
                  {farm.acres} <span>acres</span>
                </strong>
              </div>
              <div>
                <small>CURRENT CROP</small>
                <strong>{t(farm.crop)}</strong>
              </div>
              <div>
                <small>SEASON</small>
                <strong>
                  {[3, 4, 5, 6, 7, 8].includes(new Date().getMonth())
                    ? "Kharif"
                    : "Rabi"}{" "}
                  <span>{new Date().getFullYear()}</span>
                </strong>
              </div>
            </div>
          </div>
          <div className="farm-plot">
            <span>
              <Sprout size={16} />
            </span>
            <div>
              <small>FIELD NOTES</small>
              <strong>Your next insight starts here.</strong>
            </div>
            <Link to="/farmer/profile" aria-label="View farm profile">
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
        <Card className="weather-widget">
          <div className="weather-widget-head">
            <span>{t("Today’s weather")}</span>
            <Link to="/farmer/weather" aria-label="View weather details">
              <ArrowUpRight size={19} />
            </Link>
          </div>
          {!MOCK_MODE ? (
            <>
              <h2>{farm.district}</h2>
              <CloudSun size={48} />
              <p>OpenWeatherMap · Not Connected</p>
              <Link to="/farmer/weather">Weather details</Link>
            </>
          ) : (
            <>
              {" "}
              <div className="weather-location">
                <MapPin size={12} />
                {farm.district}, PK <Badge tone="neutral">DEMO</Badge>
              </div>
              <div className="weather-main">
                <div>
                  <span className="weather-temp">
                    26<sup>°</sup>
                  </span>
                  <p>
                    {t("Partly cloudy")}
                    <span>Feels like 28°</span>
                  </p>
                </div>
                <div className="weather-art">
                  <Sun />
                  <CloudSun />
                </div>
              </div>
              <div className="weather-metrics">
                <div>
                  <Droplets size={15} />
                  <strong>
                    64<small>%</small>
                  </strong>
                  <span>{t("Humidity")}</span>
                </div>
                <div>
                  <Wind size={15} />
                  <strong>
                    12<small>km/h</small>
                  </strong>
                  <span>{t("Wind")}</span>
                </div>
                <div>
                  <CloudSun size={15} />
                  <strong>
                    10<small>%</small>
                  </strong>
                  <span>Rain chance</span>
                </div>
              </div>
              <div className="weather-advice">
                <span>
                  <Sun size={16} />
                </span>
                <p>
                  A clear window for fieldwork.
                  <br />
                  <strong>Check soil moisture before watering.</strong>
                </p>
              </div>
            </>
          )}
        </Card>
      </div>
      <div className="stats-grid">
        <Stat
          label="Farm area"
          value={farm.acres}
          detail="acres"
          icon={<Sprout size={20} />}
          change="Your registered farm"
        />
        <Stat
          label="Total analyses"
          value={String(actual.length).padStart(2, "0")}
          detail="records"
          icon={<ScanLine size={20} />}
          change="Your field insights, saved"
        />
        <Stat
          label="Current crop"
          value={t(farm.crop)}
          icon={<Leaf size={20} />}
          change="Review seasonal guidance"
        />
        <Stat
          label="Farm profile"
          value={`${completion}%`}
          detail="complete"
          icon={<CheckCircle2 size={20} />}
          change="Keep your details up to date"
        />
      </div>
      <SectionTitle title="Quick actions" />
      <div className="quick-actions">
        {[
          {
            title: "Soil Analysis",
            desc: "Know your ground",
            path: "soil-analysis",
            icon: ScanLine,
          },
          {
            title: "Disease Detection",
            desc: "Check your cotton leaves",
            path: "disease-detection",
            icon: Leaf,
          },
          {
            title: "Crop Recommendation",
            desc: "Find your next crop",
            path: "crop-recommendation",
            icon: Sprout,
          },
          {
            title: "Fertilizer Advice",
            desc: "Nourish with confidence",
            path: "fertilizer-advice",
            icon: FlaskConical,
          },
          {
            title: "Irrigation",
            desc: "Make every drop count",
            path: "irrigation",
            icon: Droplets,
          },
          {
            title: "Agro Assistant",
            desc: "A helping hand, anytime",
            path: "chatbot",
            icon: MessageSquare,
          },
        ].map(({ title, desc, path, icon: Icon }) => (
          <Link to={`/farmer/${path}`} key={path}>
            <span className="quick-icon">
              <Icon size={22} />
            </span>
            <h3>{t(title)}</h3>
            <p>{desc}</p>
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <div className="dashboard-middle">
        <Card className="activity-card">
          <SectionTitle
            title="Your activity"
            action={<Badge tone="neutral">LAST 7 DAYS</Badge>}
          />
          <div className="chart-summary">
            <strong>
              Growing knowledge,
              <br />
              <span>one insight at a time.</span>
            </strong>
            <div>
              <span className="legend-dot" /> Soil analysis{" "}
              <span className="legend-dot pale" /> Leaf scans
            </div>
          </div>
          <TrendChart />
        </Card>
        <Card className="alerts-widget">
          <SectionTitle title="Field alerts" to="/farmer/alerts" />
          {!MOCK_MODE ? (
            <>
              {db
                .alerts(user!.id)
                .filter((a) => !a.muted)
                .slice(0, 2)
                .map((a) => (
                  <div key={a.id} className="alert-item">
                    <div>
                      <strong>{a.title}</strong>
                      <p>{a.action}</p>
                    </div>
                  </div>
                ))}
              {!db.alerts(user!.id).length && <p>No alerts yet.</p>}
            </>
          ) : (
            <>
              {" "}
              <div className="alert-item">
                <span className="alert-icon amber">
                  <Sun size={18} />
                </span>
                <div>
                  <div>
                    <strong>Keep an eye on the heat</strong>
                    <Badge tone="amber">Advisory</Badge>
                  </div>
                  <p>
                    Check your crop for moisture stress before the warmest part
                    of the day.
                  </p>
                  <small>Simulated weather advisory · 2 hours ago</small>
                </div>
              </div>
              <div className="alert-item">
                <span className="alert-icon green">
                  <Droplets size={18} />
                </span>
                <div>
                  <div>
                    <strong>A little moisture check</strong>
                  </div>
                  <p>
                    Review your field conditions before the next irrigation
                    window.
                  </p>
                  <small>Simulated reminder · 4 hours ago</small>
                </div>
              </div>
            </>
          )}
          <Link className="subtle-link" to="/farmer/irrigation">
            Review your irrigation plan <ArrowRight size={15} />
          </Link>
        </Card>
      </div>
      <div className="dashboard-bottom">
        <Card className="recent-card">
          <SectionTitle title="Recent analyses" to="/farmer/history" />
          {!actual.length && (
            <div className="sample-caption">
              Your uploaded records will appear here.
            </div>
          )}
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ANALYSIS</th>
                  <th>RESULT</th>
                  <th>CONFIDENCE</th>
                  <th>DATE</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 3).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="table-image">
                        <img
                          src={r.image}
                          alt={
                            r.type === "soil" ? "Soil sample" : "Leaf sample"
                          }
                        />
                        <div>
                          <strong>
                            {r.type === "soil"
                              ? "Soil analysis"
                              : "Cotton leaf scan"}
                          </strong>
                          <small>{r.location}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge>{t(r.prediction || "Awaiting inference")}</Badge>
                    </td>
                    <td>{r.confidence == null ? "—" : r.confidence + "%"}</td>
                    <td className="muted">
                      {new Date(r.date).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                      })}
                    </td>
                    <td>
                      <Link
                        aria-label={`Open ${r.prediction || r.type} analysis`}
                        to={
                          r.saved
                            ? `/farmer/history/${r.id}`
                            : `/farmer/${r.type === "soil" ? "soil-analysis" : "disease-detection"}`
                        }
                      >
                        <ArrowUpRight size={17} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <section className="season-card">
          <div className="eyebrow">
            <Sprout size={15} /> A NOTE FOR THE SEASON
          </div>
          <h3>
            Healthy soil.
            <br />A stronger start.
          </h3>
          <p>
            Rabi is a good time to review soil structure and plan balanced
            nutrition for your wheat crop.
          </p>
          <Link to="/farmer/crop-recommendation">
            Explore seasonal guidance <ArrowUpRight size={17} />
          </Link>
          <Leaf className="season-leaf" />
        </section>
      </div>
      <Card className="recent-recommendations">
        <SectionTitle title="Recent recommendations" to="/farmer/reports" />
        {db
          .recommendations()
          .filter((r) => r.owner === user!.id)
          .slice(0, 3)
          .map((r) => (
            <Link
              className="recommendation-preview"
              key={r.id}
              to="/farmer/reports"
            >
              <span className="soft-icon">
                <Sprout size={19} />
              </span>
              <div>
                <strong>{r.title}</strong>
                <p>{r.content.slice(0, 120)}…</p>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        {!db.recommendations().some((r) => r.owner === user!.id) && (
          <div className="recommendation-empty">
            <p>
              Your saved crop, fertilizer and irrigation guidance will appear
              here.
            </p>
            <Go outline to="/farmer/crop-recommendation">
              Explore crop recommendations <ArrowUpRight size={15} />
            </Go>
          </div>
        )}
      </Card>
      <div className="dashboard-note">
        <ShieldIcon />
        <span>
          CNN, weather and chatbot services are not connected. Always consult a
          local agricultural expert.
        </span>
      </div>
    </>
  );
}
function ShieldIcon() {
  return (
    <span className="note-leaf">
      <Leaf size={15} />
    </span>
  );
}
