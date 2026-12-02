// Public website. Rendered to static HTML at build time, so it ships no React to visitors.
export const COMPANY = {
  name: 'Motobond Industries',
  // Placeholder contact details: replace before going live.
  email: 'enquiries@motobond.example.com',
  phone: '+91 00000 00000',
  address: 'Plot number and industrial area, City, India',
};

// [name, description, colour of the roll drawn on its card]
const TAPES = [
  ['Masking Tape', 'Paint-line masking and temporary holding during sticker work.', '#cdeedb'],
  ['Acrylic Foam Tape', 'Bonding trims, emblems and mouldings without screws or rivets.', '#d3dae8'],
  ['Double-Sided Tissue Tape', 'Thin, clean mounting for labels, foams and interior parts.', '#f7f5ee'],
  ['PVC Pinstripe Tape', 'Accent lines and coach stripes for body panels.', '#e5484d'],
  ['Paint Protection Film', 'Clear strips for sills, edges and high-contact paint.', '#8fd4ff'],
  ['Reflective Tape', 'Visibility marking for commercial vehicles and equipment.', '#cfd4de'],
  ['Wrap Vinyl Strip', 'Colour accents, blackouts and brand graphics.', '#1b2a52'],
  ['Application Transfer Tape', 'Lifts and positions cut graphics in one aligned piece.', '#a9d8ff'],
  ['PET Heat-Resistant Tape', 'Masking and insulation where temperatures climb.', '#f0a000'],
  ['Cloth Harness Tape', 'Wire bundling that cuts abrasion and rattle.', '#3b4150'],
];

const INDUSTRIES = [
  ['Tier 1 automotive suppliers', 'Tape supply for assemblies that go straight to vehicle makers, with each roll identified in our stock system.'],
  ['Tier 2 component makers', 'Cut-to-requirement lengths, so smaller runs do not mean buying a full roll.'],
  ['Vehicle branding and stickering', 'Pinstripes, vinyl strips and transfer tape for fleet and showroom graphics.'],
  ['Commercial vehicle body builders', 'Reflective marking, protection film and bonding tape for fabricated bodies.'],
];

const CAPABILITIES = [
  ['Bulk sourcing', 'Around 200 tape specifications bought in bulk from multiple vendors.'],
  ['Cut to length', 'We cut the length you need from a full roll and return the balance to the shelf.'],
  ['Roll-level tracking', 'Every roll carries a unique ID and a recorded remaining length.'],
  ['Controlled stock', 'Receipts, cuts and adjustments are logged. Damaged material is withdrawn from stock.'],
];

export const PAGES = {
  '/': {
    title: 'Motobond Industries | Automotive Tapes for Tier 1 and Tier 2 Suppliers',
    description: 'Automotive branding and stickering tapes: masking, acrylic foam, pinstripe, protection film and more, cut to the length you need.',
  },
  '/products': {
    title: 'Automotive Tape Categories | Motobond Industries',
    description: 'Ten categories of automotive tape, from masking and acrylic foam to reflective tape and paint protection film.',
  },
  '/industries': {
    title: 'Industries Served | Motobond Industries',
    description: 'Tape supply for Tier 1 and Tier 2 automotive suppliers, vehicle branding teams and body builders.',
  },
  '/capabilities': {
    title: 'Sourcing and Cut-to-Length Capabilities | Motobond Industries',
    description: 'Bulk sourcing, cut-to-length supply and roll-level stock traceability for automotive tapes.',
  },
  '/contact': {
    title: 'Contact and Enquiries | Motobond Industries',
    description: 'Send Motobond Industries your tape specification, width, length and quantity for a quotation.',
  },
};

const NAV = [['/products', 'Products'], ['/industries', 'Industries'], ['/capabilities', 'Capabilities'], ['/contact', 'Contact']];
const STAFF = [['/employee', 'Employee', ''], ['/admin', 'Admin', 'admin']];

/* ---------- Tape artwork (inline SVG, no image files) ---------- */

// One roll seen face-on: wound layers, a cardboard core and a hole. Colours come from the caller.
function Roll({ id, cx: x, cy: y, r: radius, color, rings = 9 }) {
  const [cx, cy, r] = [Number(x), Number(y), Number(radius)];
  const core = r * 0.46;
  const rad = (deg) => (deg * Math.PI) / 180;
  const arc = r * 0.93;
  const pt = (deg) => `${(cx + arc * Math.cos(rad(deg))).toFixed(1)} ${(cy + arc * Math.sin(rad(deg))).toFixed(1)}`;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-shade`} cx="34%" cy="28%" r="85%">
          <stop offset="0" stopColor="#fff" stopOpacity=".5" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".28" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={color} />
      {Array.from({ length: rings }, (_, i) => (
        <circle key={i} cx={cx} cy={cy} r={(core + ((r - core) * (i + 1)) / (rings + 1)).toFixed(1)} fill="none" stroke="#000" strokeOpacity=".14" strokeWidth={(r * 0.006 + 0.6).toFixed(2)} />
      ))}
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-shade)`} />
      <circle cx={cx} cy={cy} r={core} fill="#c9a56a" />
      <circle cx={cx} cy={cy} r={(core * 0.74).toFixed(1)} fill="var(--hole,#04130d)" />
      <path d={`M${pt(200)} A${arc.toFixed(1)} ${arc.toFixed(1)} 0 0 1 ${pt(252)}`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth={(r * 0.03).toFixed(1)} strokeLinecap="round" />
    </g>
  );
}

// Small roll used on product cards.
const RollIcon = ({ color }) => (
  <svg className="roll-icon" viewBox="0 0 64 64" aria-hidden="true" style={{ '--roll': color }}>
    <Roll id={`i${color.slice(1)}`} cx="32" cy="32" r="29" color={color} rings={5} />
  </svg>
);

// Tapes stuck across the bottom of a banner. The yellow one is printed like real branded tape.
const Tapes = () => (
  <div className="hero-tapes" aria-hidden="true">
    <div className="tp tp-cream" />
    <div className="tp tp-blue" />
    <div className="tp tp-yellow">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} style={{ display: 'contents' }}><b>Motobond</b><b>Cut to length</b><b>Every roll tracked</b></span>
      ))}
    </div>
  </div>
);

// Photos live in client/public. Each has a full-size file and a smaller copy for phones: name.jpg and name-<small>.jpg
const PHOTOS = {
  application: { file: 'automotive-application', small: 720, w: 1408, h: 896, alt: 'A technician applying green masking tape along the body of a black car in a workshop' },
  machines: { file: 'cutting-facility', small: 720, w: 1408, h: 896, alt: 'A tape converting line with wide rolls being slit into narrower tape and wound onto cores' },
  range: { file: 'hero-tapes', small: 900, w: 1600, h: 1024, alt: 'A row of tape rolls on a workbench: red acrylic foam, masking, reflective and black pinstripe tapes' },
};
const Photo = ({ name, sizes, eager = false }) => {
  const { file, small, w, h, alt } = PHOTOS[name];
  return (
    <img className="photo" src={`/${file}.jpg`} srcSet={`/${file}-${small}.jpg ${small}w, /${file}.jpg ${w}w`} sizes={sizes}
      width={w} height={h} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
  );
};
const WidePhoto = ({ name, caption, heading, text, points = [], cta = 'Request a quotation' }) => (
  <figure className="wide-photo">
    <Photo name={name} sizes="(max-width: 900px) 100vw, 700px" eager />
    <figcaption>
      {heading && <h2>{heading}</h2>}
      {text && <p>{text}</p>}
      {points.length > 0 && <ul className="tick-list">{points.map((point) => <li key={point}>{point}</li>)}</ul>}
      <span className="photo-note">{caption}</span>
      <a className="button" href="/contact">{cta}</a>
    </figcaption>
  </figure>
);

const Chevron = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

// A normal link to the home page. The small script in the page template turns it into "go back one page" when the visitor came from this site.
const Back = () => <a className="back" href="/" data-back>{<Chevron />}Back</a>;

const Logo = () => (
  <a className="logo" href="/">
    <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="none" stroke="#6edc6e" strokeWidth="7" />
      <path d="M16 28h15v-7H20" fill="#6edc6e" />
    </svg>
    Motobond Industries
  </a>
);

// The signature graphic: one roll, one cut, the balance back on the shelf.
const CutDiagram = () => (
  <figure className="cut-figure">
    <div className="strip" aria-hidden="true">
      <span className="strip-kept">65 m back on the shelf</span>
      <span className="strip-cut">35 m cut</span>
    </div>
    <div className="ruler" aria-hidden="true" />
    <figcaption>A 100 m roll after a 35 m cut. The same roll ID now records 65 m.</figcaption>
  </figure>
);

const Cards = ({ items, level = 'h3' }) => {
  const Heading = level;
  return (
    <ul className="feature-list">
      {items.map(([title, body, color]) => (
        <li key={title}>
          {color && <RollIcon color={color} />}
          <Heading>{title}</Heading>
          <p>{body}</p>
        </li>
      ))}
    </ul>
  );
};

const Enquiry = () => (
  <form className="form enquiry" id="enquiry" action="/api/enquiries" method="post">
    <label>Name<input name="name" required maxLength="200" autoComplete="name" /></label>
    <label>Company<input name="company" maxLength="200" autoComplete="organization" /></label>
    <label>Email<input name="email" type="email" required autoComplete="email" /></label>
    <label>Phone<input name="phone" type="tel" maxLength="20" autoComplete="tel" /></label>
    <label className="wide">Tape, width, length and quantity<textarea name="message" rows="5" required maxLength="2000" /></label>
    <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex="-1" autoComplete="off" /></label>
    <button className="button">Send enquiry</button>
    <p className="form-status" role="status" />
  </form>
);

function Home() {
  return (
    <>
      <section className="hero">
        <img className="hero-photo" src="/hero-tapes.jpg" srcSet="/hero-tapes-900.jpg 900w, /hero-tapes.jpg 1600w" sizes="(max-width: 900px) 100vw, 72vw"
          width="1600" height="1024" alt="" aria-hidden="true" fetchPriority="high" decoding="async" />
        <div className="wrap hero-grid">
          <div>
            <h1>Automotive tape, cut to the length your line needs.</h1>
            <p className="lead">Motobond Industries supplies branding and stickering tapes to Tier 1 and Tier 2 automotive suppliers.</p>
            <p className="actions">
              <a className="button yellow" href="/contact">Request a quotation</a>
              <a className="button secondary" href="/products">View tape categories</a>
            </p>
          </div>
        </div>
        <Tapes />
      </section>
      <div className="surface">
        <section className="wrap band">
          <div className="split split-even">
            <div>
              <h2>One supplier for the tapes on a vehicle programme</h2>
              <p className="intro">We buy adhesive tapes in bulk from several vendors and hold them as individually tracked rolls. You order the specification and the length. We cut it, record it and keep the rest ready for the next job.</p>
            </div>
            <figure className="photo-frame plain"><Photo name="machines" sizes="(max-width: 900px) 100vw, 540px" /></figure>
          </div>
          <Cards items={CAPABILITIES} />
          <CutDiagram />
        </section>
      </div>
      <section className="band white-band">
        <div className="wrap split">
          <figure className="photo-frame">
            <Photo name="application" sizes="(max-width: 900px) 100vw, 560px" />
          </figure>
          <div>
            <h2>Applied by hand on the line, so each length is cut to the job</h2>
            <p className="intro">Masking, pinstripe and protection tapes are laid by hand, panel by panel. We cut each length to the job and keep the rest of the roll on the shelf, so a small run does not mean buying a full roll.</p>
            <p className="actions"><a className="button" href="/products">See the tape categories</a></p>
          </div>
        </div>
      </section>
      <div className="surface">
        <section className="wrap band">
          <h2>Tape categories</h2>
          <Cards items={TAPES.slice(0, 4)} />
          <p><a href="/products">See all ten categories</a></p>
        </section>
      </div>
      <section className="band dark photo-dark">
        <img className="dark-photo" src="/automotive-application-720.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async" />
        <div className="wrap">
          <h2>Who we supply</h2>
          <Cards items={INDUSTRIES} />
          <p className="actions"><a className="button yellow" href="/contact">Send your specification</a></p>
        </div>
      </section>
    </>
  );
}

function Content({ path }) {
  if (path === '/') return <Home />;
  const pages = {
    '/products': ['Products and tape categories', 'Widths, thicknesses and finishes vary by category. Tell us your specification and we will confirm availability.', (
      <>
        <WidePhoto name="range" caption="Acrylic foam, masking, reflective and pinstripe tapes on the bench."
          heading="Ten categories, one supplier"
          text="From paint-line masking to bonding foam and reflective marking, we stock the tapes a vehicle programme needs. Send us the specification and we confirm what is on the shelf."
          points={['Around 200 tape specifications', 'Cut to the exact length you need', 'Every roll has its own ID', 'Quotation on request']} />
        <Cards items={TAPES} level="h2" />
      </>
    )],
    '/industries': ['Industries we serve', 'Our customers apply tape to vehicles and to the parts that go into them.', (
      <>
        <WidePhoto name="application" caption="Green masking tape being laid along a car body panel."
          heading="Tape for the line and the finished vehicle"
          text="We supply the suppliers that build vehicle parts and the teams that brand and finish them. Small runs are cut to the job, so nobody buys a full roll for a short application."
          points={['Tier 1 and Tier 2 suppliers', 'Vehicle branding and stickering', 'Commercial vehicle body builders', 'Hand-applied tapes cut to length']} />
        <Cards items={INDUSTRIES} level="h2" />
      </>
    )],
    '/capabilities': ['Company capabilities', 'How material moves from vendor delivery to your cut length.', (
      <>
        <WidePhoto name="machines" caption="Wide rolls are slit and rewound into narrower tape."
          heading="From vendor delivery to your cut length"
          text="Material is bought in bulk, logged roll by roll, and cut when you order. The balance goes back on the shelf with its new length recorded."
          points={['Bulk sourcing from several vendors', 'Roll-level tracking with unique IDs', 'Every cut and adjustment logged', 'Damaged material withdrawn from stock']} cta="Send your specification" />
        <Cards items={CAPABILITIES} level="h2" />
        <CutDiagram />
      </>
    )],
    '/contact': ['Contact and enquiries', 'Send the specification, width, length and quantity you need.', (
      <div className="contact-grid">
        <Enquiry />
        <address className="contact-card">
          <h2>Contact details</h2>
          <p><a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
          <p><a href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}>{COMPANY.phone}</a></p>
          <p>{COMPANY.address}</p>
        </address>
      </div>
    )],
  };
  const [title, intro, body] = pages[path] || ['Page not found', 'The address may be mistyped. Use the menu above or go back.', null];
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Back />
          <h1>{title}</h1>
          <p className="intro">{intro}</p>
        </div>
        <Tapes />
      </section>
      <div className="surface">
        <section className="wrap band page-body">{body}</section>
      </div>
    </>
  );
}

export default function Site({ path }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="wrap">
          <Logo />
          <div className="menu">
            <nav aria-label="Main">
              {NAV.map(([href, label]) => <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
            </nav>
            <nav className="staff" aria-label="Staff portals">
              {STAFF.map(([href, label, kind]) => <a key={href} href={href} className={kind || undefined} rel="nofollow">{label}</a>)}
            </nav>
          </div>
        </div>
      </header>
      <main id="main"><Content path={path} /></main>
      <footer className="site-footer">
        <div className="wrap">
          <div><strong>{COMPANY.name}</strong><p>Automotive branding and stickering tapes.</p></div>
          <nav aria-label="Footer">{NAV.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
          <nav aria-label="Staff portal links">{STAFF.map(([href, label]) => <a key={href} href={href} rel="nofollow">{label} portal</a>)}</nav>
          <p className="legal">© {new Date().getFullYear()} {COMPANY.name}</p>
        </div>
      </footer>
    </>
  );
}
