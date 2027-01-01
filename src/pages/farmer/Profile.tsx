import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { MapPin, Save, CheckCircle2, ArrowRight } from "lucide-react";
import { useApp } from "../../contexts/AppContext";
import { db, profileService } from "../../services/data";
import {
  PageTitle,
  Card,
  Field,
  Select,
  Button,
  Badge,
  Notice,
} from "../../components/ui";
import { crops } from "../../data/seed";
export default function Profile() {
  const { i18n } = useTranslation();
  const { user, toast } = useApp();
  const onboarding = useLocation().pathname.includes("onboarding");
  const navigate = useNavigate();
  const [farm, setFarm] = useState(() => {
    const profile = db.farm(user!.id);
    return {
      ...profile,
      crop: profile.crop || crops[0],
      language:
        onboarding && i18n.language === "ur" ? "Urdu" : profile.language,
    };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (key: keyof typeof farm, value: string) =>
    setFarm({ ...farm, [key]: value });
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
        eyebrow="ROOTED IN YOUR LAND"
        title={onboarding ? "Let’s get to know your farm." : "Farm Profile"}
        description="A few details help keep your guidance relevant to your field."
      />
      <div className="profile-grid">
        <Card>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await profileService.save(user!.id, farm);
                await i18n.changeLanguage(
                  farm.language === "Urdu" ? "ur" : "en",
                );
                toast("Farm profile saved.");
                if (onboarding) navigate("/farmer/dashboard");
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <h2>Your farm details</h2>
            <div className="form-grid">
              {[
                ["name", "Farmer name"],
                ["district", "District"],
                ["tehsil", "Tehsil"],
                ["village", "Village"],
              ].map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  required
                  value={farm[key as keyof typeof farm]}
                  onChange={(e) =>
                    update(key as keyof typeof farm, e.target.value)
                  }
                />
              ))}
              <Field
                label="Farm size (acres)"
                type="number"
                min="0.1"
                step="0.1"
                required
                value={farm.acres}
                onChange={(e) => update("acres", e.target.value)}
              />
              <Select
                label="Main crop"
                options={crops}
                value={farm.crop}
                onChange={(v) => update("crop", v)}
              />
              <Select
                label="Preferred language"
                options={["English", "Urdu"]}
                value={farm.language}
                onChange={(v) => update("language", v)}
              />
              <Field
                label="GPS coordinates (optional)"
                value={farm.gps}
                placeholder="29.3956, 71.6836"
                onChange={(e) => update("gps", e.target.value)}
              />
            </div>
            <div className="location-consent">
              <p>
                Sharing your location is optional. Your browser will ask for
                permission before accessing GPS.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!navigator.geolocation) {
                    setError("Location is unavailable on this device.");
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (p) =>
                      update(
                        "gps",
                        `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`,
                      ),
                    () =>
                      setError(
                        "Location permission was declined or unavailable. You can enter it manually.",
                      ),
                  );
                }}
              >
                <MapPin size={16} />
                Allow location access
              </Button>
            </div>
            {error && <Notice tone="error">{error}</Notice>}
            <Button disabled={busy}>
              <Save size={16} />
              {busy
                ? "Saving…"
                : onboarding
                  ? "Save & explore your dashboard"
                  : "Save farm profile"}
              <ArrowRight size={16} />
            </Button>
          </form>
        </Card>
        <div>
          <Card>
            <span className="soft-icon">
              <CheckCircle2 size={27} />
            </span>
            <h3>Your farm, a little more connected.</h3>
            <p>
              Complete your profile to keep your field context close at hand.
            </p>
            <div className="completion">
              <strong>{completion}%</strong>
              <span>complete</span>
            </div>
            <div className="progress">
              <span style={{ width: `${completion}%` }} />
            </div>
            <Badge>{farm.district}, Punjab</Badge>
          </Card>
          <Notice>
            Your farm profile is linked to your account. GPS is optional.
          </Notice>
        </div>
      </div>
    </>
  );
}
