import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ScanLine,
  Leaf,
  ArrowUpRight,
  ArrowRight,
  Sprout,
  Droplets,
  CloudSun,
  MessageSquare,
  FlaskConical,
  MapPin,
  Check,
  Plus,
  Minus,
  ShieldCheck,
  Layers,
  Camera,
  Mail,
  GraduationCap,
} from "lucide-react";
import { photos } from "../../data/seed";
import { Button, Go, Card, Field, PageTitle, Badge } from "../../components/ui";
import { useApp } from "../../contexts/AppContext";
import { write, read, uid, delay } from "../../services/storage";
export const features = [
  {
    icon: ScanLine,
    title: "Soil Analysis",
    text: "Get to know the ground beneath your feet. Explore sandy, clay and loamy soil classifications.",
    to: "/farmer/soil-analysis",
  },
  {
    icon: Leaf,
    title: "Disease Detection",
    text: "Spot the signs early. Explore cotton leaf health with image-based, simulated disease screening.",
    to: "/farmer/disease-detection",
  },
  {
    icon: Sprout,
    title: "Crop Recommendation",
    text: "The right crop for the right conditions. Discover options suited to your soil and season.",
    to: "/farmer/crop-recommendation",
  },
  {
    icon: FlaskConical,
    title: "Fertilizer Advice",
    text: "Make informed nutrient decisions with practical guidance and laboratory testing advice.",
    to: "/farmer/fertilizer-advice",
  },
  {
    icon: CloudSun,
    title: "Weather",
    text: "Plan with the sky in mind. View local forecasts and weather-related farming insights.",
    to: "/farmer/weather",
  },
  {
    icon: Droplets,
    title: "Irrigation",
    text: "Every drop matters. Build an advisory watering plan for your crop and soil.",
    to: "/farmer/irrigation",
  },
  {
    icon: MessageSquare,
    title: "Agro Assistant",
    text: "A little help, whenever you need it. Explore agricultural guidance in English and Urdu.",
    to: "/farmer/chatbot",
  },
  {
    icon: Layers,
    title: "History",
    text: "Your field knowledge, in one place. Save analyses, revisit results and download reports.",
    to: "/farmer/history",
  },
];
const faqs = [
  [
    "What is Agro-Detector?",
    "Agro-Detector is a University of Central Punjab FYP prototype for AI-assisted soil and cotton leaf analysis, weather guidance and farm planning, focused on Bahawalpur.",
  ],
  [
    "Are the AI results and weather live?",
    "No. All predictions, forecasts, statistics and assistant responses are explicitly simulated. The service layer is ready for future FastAPI, locally trained TensorFlow models, OpenWeatherMap and Dialogflow integration.",
  ],
  [
    "Can a soil image measure pH or nutrients?",
    "No. An ordinary photograph cannot accurately measure pH, NPK or chemical composition. Always use laboratory soil testing for nutrient decisions.",
  ],
  [
    "Can I use the platform in Urdu?",
    "Yes. Use the language selector to switch the interface direction and available translations between English and Urdu.",
  ],
  [
    "Will my photographs be used for training?",
    "Training consent is optional and controlled in privacy settings. This frontend stores compressed demonstration images in your browser; no images are uploaded to an external training service.",
  ],
  [
    "Does it work without an internet connection?",
    "Previously saved results remain available in browser storage. Up to five analyses can be queued, then retried after reconnecting. A first visit requires an internet connection.",
  ],
];
export function FAQ() {
  const [active, setActive] = useState<number | null>(0);
  return (
    <div className="faq-list">
      {faqs.map(([q, a], i) => (
        <div key={q} className={active === i ? "expanded" : ""}>
          <button
            aria-expanded={active === i}
            onClick={() => setActive(active === i ? null : i)}
          >
            {q}
            {active === i ? <Minus size={18} /> : <Plus size={18} />}
          </button>
          {active === i && <p>{a}</p>}
        </div>
      ))}
    </div>
  );
}
export function HowSteps() {
  return (
    <div className="how-steps">
      {[
        {
          n: "01",
          icon: Camera,
          title: "Capture your field",
          text: "Take a clear photograph of your soil or a cotton leaf in natural light.",
        },
        {
          n: "02",
          icon: ScanLine,
          title: "Discover the insights",
          text: "Explore a clearly labelled simulated classification and practical guidance.",
        },
        {
          n: "03",
          icon: Sprout,
          title: "Plan your next step",
          text: "Save your results, explore recommendations and speak to a local expert.",
        },
      ].map(({ n, icon: Icon, title, text }) => (
        <div key={n}>
          <span className="step-number">{n}</span>
          <span className="step-icon">
            <Icon size={26} />
          </span>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
}
export function Landing() {
  const { t } = useTranslation();
  return (
    <>
      <section className="landing-hero">
        <img
          src={photos.hero}
          alt="Lush green agricultural fields beneath a peaceful open sky"
        />
        <div className="hero-shade" />
        <div className="hero-content">
          <div className="hero-kicker">
            <span /> ROOTED IN BAHAWALPUR. BUILT FOR TOMORROW.
          </div>
          <h1>{t("Smart Farming Starts with Agro-Detector")}</h1>
          <p>
            Know your soil. Understand your crops.
            <br />
            Make every season a little smarter with AI-powered agricultural
            guidance.
          </p>
          <div className="hero-buttons">
            <Go to="/farmer/soil-analysis">
              {t("Start Soil Analysis")}
              <ArrowUpRight size={19} />
            </Go>
            <Go to="/features" outline>
              {t("Explore Features")}
              <ArrowRight size={17} />
            </Go>
          </div>
          <div className="hero-note">
            <ShieldCheck size={16} /> A university research initiative.
            Thoughtfully built for local farmers.
          </div>
        </div>
        <div className="hero-insight">
          <div className="insight-top">
            <span className="round-icon">
              <Sprout size={22} />
            </span>
            <Badge>GROW WITH CONFIDENCE</Badge>
          </div>
          <h3>
            Your land.
            <br />A world of potential.
          </h3>
          <div className="insight-rule" />
          <p>
            Local knowledge meets
            <br />
            smarter farming possibilities.
          </p>
          <div className="insight-bottom">
            <span>
              <MapPin size={13} /> Bahawalpur, PK
            </span>
            <ArrowUpRight size={22} />
          </div>
        </div>
        <div className="hero-bottom">
          <span>THE FUTURE OF FARMING IS ROOTED HERE</span>
          <span>SCROLL TO EXPLORE ↓</span>
        </div>
      </section>
      <section className="value-strip">
        <div>
          <ScanLine />
          <h3>Understand your soil</h3>
          <p>Better insights, from the ground up.</p>
        </div>
        <div>
          <Leaf />
          <h3>Care for every crop</h3>
          <p>Recognize symptoms. Act thoughtfully.</p>
        </div>
        <div>
          <Droplets />
          <h3>Make every drop count</h3>
          <p>Practical guidance for wiser watering.</p>
        </div>
        <div>
          <MessageSquare />
          <h3>Guidance in your language</h3>
          <p>Made for you. In English and Urdu.</p>
        </div>
      </section>
      <section className="public-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              <span /> YOUR FIELD. CONNECTED.
            </div>
            <h2>
              Everything your farm needs.
              <br />
              <span>A little closer to hand.</span>
            </h2>
          </div>
          <p>
            From the soil beneath your feet to the weather above,
            <br />
            bring your farming decisions into one simple workspace.
          </p>
        </div>
        <div className="feature-grid">
          {features.slice(0, 6).map(({ icon: Icon, title, text, to }, i) => (
            <Link to={to} className="feature-card" key={title}>
              <div className="feature-card-top">
                <span>
                  <Icon size={25} />
                </span>
                <ArrowUpRight size={20} />
              </div>
              <small>0{i + 1}</small>
              <h3>{t(title)}</h3>
              <p>{text}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="local-section">
        <div className="local-photo">
          <img
            src={photos.farmer}
            alt="Young plants growing in carefully cultivated agricultural soil"
            loading="lazy"
          />
          <span>
            <MapPin size={16} /> BAHAWALPUR, PUNJAB
          </span>
        </div>
        <div className="local-copy">
          <div className="eyebrow">LOCAL ROOTS. MEANINGFUL RESEARCH.</div>
          <h2>
            Better farming starts
            <br />
            with understanding
            <br />
            <em>our own land.</em>
          </h2>
          <p>
            Every region tells a different story. We’re building the foundation
            for soil and cotton-leaf datasets that reflect the fields and
            growing conditions of Bahawalpur.
          </p>
          <p>
            Our local dataset initiative connects thoughtful collection, expert
            review and responsible AI research. The current platform uses
            clearly labelled demonstration data.
          </p>
          <Go to="/about" outline>
            Meet the project <ArrowUpRight size={16} />
          </Go>
        </div>
      </section>
      <section className="public-section how-section">
        <div className="eyebrow">SIMPLE STEPS. SMARTER POSSIBILITIES.</div>
        <h2>From your field to your next move.</h2>
        <HowSteps />
      </section>
      <section className="faq-section">
        <div>
          <div className="eyebrow">A LITTLE CLARITY</div>
          <h2>
            Good questions.
            <br />
            Clear answers.
          </h2>
          <p>
            Getting started should feel simple.
            <br />
            Here’s what you might like to know.
          </p>
          <Link to="/faq">
            Explore all questions <ArrowUpRight size={17} />
          </Link>
        </div>
        <FAQ />
      </section>
      <section className="final-cta">
        <div>
          <div className="eyebrow">LET’S GROW SOMETHING BETTER</div>
          <h2>
            Your next chapter
            <br />
            starts in the field.
          </h2>
          <p>A smarter workspace for the way you farm.</p>
        </div>
        <Go to="/register">
          Create your free demo account <ArrowUpRight size={19} />
        </Go>
        <Sprout className="cta-plant" />
      </section>
    </>
  );
}
export function PublicPage() {
  const { pathname } = useLocation();
  const key = pathname.slice(1);
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const titles: Record<string, [string, string]> = {
    features: [
      "Thoughtful tools. Healthier possibilities.",
      "Explore a connected toolkit for your soil, crops and farming decisions.",
    ],
    "how-it-works": [
      "A smarter season starts here.",
      "Three simple steps from a field photograph to practical agricultural guidance.",
    ],
    about: [
      "Rooted in research. Growing with purpose.",
      "A local agricultural technology initiative from the University of Central Punjab.",
    ],
    contact: [
      "Let’s start a conversation.",
      "Questions about the project? We would love to hear from you.",
    ],
    faq: [
      "A little clarity for the road ahead.",
      "Answers about Agro-Detector, its capabilities and the research behind it.",
    ],
    help: [
      "How can we help you grow?",
      "Find your way around your agricultural workspace.",
    ],
    "privacy-policy": [
      "Your data, handled thoughtfully.",
      "Privacy policy · Last updated December 2026",
    ],
    "terms-and-conditions": [
      "A clear foundation.",
      "Terms & conditions · Academic demonstration platform",
    ],
  };
  const [title, description] = titles[key] || titles.help;
  return (
    <div className="public-inner">
      <div className="public-page-intro">
        <div className="eyebrow">
          AGRO-DETECTOR / {key.replaceAll("-", " ").toUpperCase()}
        </div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {key === "features" && (
        <div className="feature-grid">
          {features.map(({ icon: Icon, title, text, to }) => (
            <Link className="feature-card" to={to} key={title}>
              <Icon size={28} />
              <h3>{title}</h3>
              <p>{text}</p>
              <ArrowUpRight size={20} />
            </Link>
          ))}
        </div>
      )}
      {key === "how-it-works" && (
        <>
          <HowSteps />
          <div className="wide-photo">
            <img src={photos.field} alt="Open farmland" />
          </div>
          <Card>
            <h2>Responsible by design</h2>
            <p>
              Upload a JPG, PNG or WebP image under 10 MB. Images are compressed
              locally. Results are simulated, saved only in your browser and
              available for PDF export. A field image cannot measure soil pH or
              NPK, and a leaf image is not a confirmed diagnosis.
            </p>
            <Go to="/register">
              Get started <ArrowRight size={16} />
            </Go>
          </Card>
        </>
      )}
      {key === "about" && (
        <>
          <div className="about-grid">
            <img
              src={photos.farmer}
              alt="Locally focused agricultural research"
            />
            <div>
              <Badge>FYP · F26CS070</Badge>
              <h2>Technology that understands the field.</h2>
              <p>
                Agro-Detector — AI-Smart Soil and Crop Analysis System helps
                farmers explore soil types, cotton leaf symptoms, crop
                suitability, fertilizer guidance, weather and irrigation in one
                accessible workspace.
              </p>
              <p>
                Our target region is Bahawalpur, Punjab, Pakistan. The planned
                system uses locally collected, reviewed datasets to support
                agricultural AI research. No sample photography is represented
                as genuine local collection.
              </p>
              <h3>Our objectives</h3>
              <ul className="check-list">
                <li>
                  <Check /> Accessible English and Urdu agricultural guidance
                </li>
                <li>
                  <Check /> Responsible soil and cotton-leaf classification
                  research
                </li>
                <li>
                  <Check /> Practical, locally relevant farm planning tools
                </li>
                <li>
                  <Check /> Transparent datasets and expert-reviewed knowledge
                </li>
              </ul>
            </div>
          </div>
          <div className="team-grid">
            <Card>
              <GraduationCap />
              <h3>University of Central Punjab</h3>
              <p>Faculty of Information Technology and Computer Science</p>
              <strong>Supervisor: Ihtisham ul Haq</strong>
            </Card>
            <Card>
              <Sprout />
              <h3>Muhammad Abdullah</h3>
              <p>L1F23BSCS0556</p>
              <Badge>Project team · F26CS070</Badge>
            </Card>
            <Card>
              <Leaf />
              <h3>Jahanzaib</h3>
              <p>L1F23BSCS0560</p>
              <Badge>Project team · F26CS070</Badge>
            </Card>
          </div>
        </>
      )}
      {key === "contact" && (
        <div className="contact-grid">
          <Card>
            <h2>Send us a message</h2>
            {sent ? (
              <div className="empty">
                <Check size={40} />
                <h3>Your message is saved.</h3>
                <p>
                  Your mock submission was saved in this browser. No email was
                  sent.
                </p>
                <Button onClick={() => setSent(false)}>
                  Write another message
                </Button>
              </div>
            ) : (
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  const data = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  await delay();
                  write("contacts", [
                    ...read("contacts", []),
                    { ...data, id: uid(), date: new Date().toISOString() },
                  ]);
                  setBusy(false);
                  setSent(true);
                  toast("Message saved in this demonstration.");
                }}
              >
                <Field label="Full name" name="name" required minLength={2} />
                <Field
                  label="Email address"
                  type="email"
                  name="email"
                  required
                />
                <Field label="Subject" name="subject" required />
                <Field label="Message">
                  <textarea name="message" required minLength={10} rows={5} />
                </Field>
                <Button disabled={busy}>
                  {busy ? "Saving…" : "Send message"}
                  <ArrowUpRight size={17} />
                </Button>
              </form>
            )}
          </Card>
          <div className="contact-info">
            <Mail size={30} />
            <h2>
              Good ideas grow
              <br />
              through conversation.
            </h2>
            <p>
              Reach our project team through this demonstration contact form.
            </p>
            <p>
              <MapPin size={18} /> University of Central Punjab
              <br />
              Lahore, Pakistan
            </p>
            <Badge>Research focus: Bahawalpur, Punjab</Badge>
          </div>
        </div>
      )}
      {key === "faq" && <FAQ />}
      {key === "help" && (
        <>
          <div className="team-grid">
            {[
              [
                "Getting started",
                "Create an account, complete your farm profile and explore your dashboard.",
                "/register",
              ],
              [
                "Your first analysis",
                "Capture a clear image in natural light. Upload it and explore a simulated result.",
                "/how-it-works",
              ],
              [
                "Need a hand?",
                "Send a question to our project team through the contact form.",
                "/contact",
              ],
            ].map(([title, desc, to]) => (
              <Card key={title}>
                <h3>{title}</h3>
                <p>{desc}</p>
                <Go to={to} outline>
                  Learn more <ArrowUpRight size={16} />
                </Go>
              </Card>
            ))}
          </div>
          <FAQ />
        </>
      )}
      {["privacy-policy", "terms-and-conditions"].includes(key) && (
        <article className="legal-copy">
          {(key === "privacy-policy"
            ? [
                [
                  "What this demonstration stores",
                  "Non-sensitive account identifiers, farm details, compressed analysis images, preferences and mock records are stored locally in your browser. Passwords and bearer tokens are never persisted in browser storage.",
                ],
                [
                  "Your choices",
                  "You can remove individual analyses, clear conversations, change training consent, or delete your demonstration account in Settings. Location sharing is optional and requires browser permission.",
                ],
                [
                  "Research and images",
                  "This frontend does not send images to an AI training system. Optional training consent is recorded locally for a future backend. Placeholder images are not locally collected research data.",
                ],
                [
                  "External resources",
                  "Photography is bundled locally, including clearly labelled synthetic demonstration artwork. Optional Google Fonts requests can be disabled by self-hosting the fonts.",
                ],
                [
                  "Data retention",
                  "Local demonstration data remains until you remove it or clear browser storage. Avoid entering sensitive personal information into a shared browser.",
                ],
              ]
            : [
                [
                  "Academic demonstration",
                  "Agro-Detector is a university Final Year Project. All AI predictions, weather, service statuses and performance metrics are simulated until a real backend is connected.",
                ],
                [
                  "Agricultural guidance",
                  "Guidance is general and advisory. It is not a substitute for laboratory soil testing, field inspection or a qualified agronomist. Do not use simulated results as a sole basis for pesticide, fertilizer or irrigation decisions.",
                ],
                [
                  "Responsible use",
                  "Only upload images you have permission to use. Do not upload personal or confidential information. Public administrator registration is unavailable.",
                ],
                [
                  "Availability",
                  "The prototype has no uptime guarantee. Local storage may be cleared by your browser. Download important demonstration reports.",
                ],
                [
                  "Contact",
                  "Questions can be submitted through the Contact page. Project group: F26CS070, University of Central Punjab.",
                ],
              ]
          ).map(([h, p]) => (
            <section key={h}>
              <h2>{h}</h2>
              <p>{p}</p>
            </section>
          ))}
        </article>
      )}
    </div>
  );
}
