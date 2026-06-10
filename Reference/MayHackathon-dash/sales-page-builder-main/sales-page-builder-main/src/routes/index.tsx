import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VoiceBridge — Talk it once. It lands in the right Notion database." },
      { name: "description", content: "VoiceBridge listens, figures out if your thought is a journal, task, note, or idea — and files it in the right Notion database with title and date already filled. Free, no card. Google Docs, OneNote, Obsidian next." },
      { property: "og:title", content: "VoiceBridge — Talk it once. It lands in the right Notion database." },
      { property: "og:description", content: "The voice layer for the Notion workspace you already built. Free tier, 2-minute setup." },
    ],
  }),
  component: Index,
});

function Index() {
  const bars = Array.from({ length: 24 });
  return (
    <div className="vb-page">
      {/* NAV */}
      <nav className="vb-nav">
        <div className="vb-container vb-nav-row">
          <a href="#" className="vb-logo">
            <span className="vb-logo-mark">V</span>
            VoiceBridge
          </a>
          <div className="vb-nav-links">
            <a href="#how">How it works</a>
            <a href="#compare">Compare</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
            <a href="#cta" className="vb-btn vb-btn-primary">Start free →</a>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="vb-hero">
        <div className="vb-container vb-hero-grid">
          <div>
            <span className="vb-eyebrow">For Notion power users</span>
            <h1 className="vb-h1">
              The voice layer for your <em>second brain.</em>
            </h1>
            <p className="vb-lede">
              VoiceBridge listens, figures out if your thought is a journal, task, note, or idea — and files it where it belongs. Title and date already filled. You never open Notion.
            </p>
            <div className="vb-hero-actions">
              <a href="#cta" className="vb-btn vb-btn-primary">Start free — no card</a>
              <a href="#how" className="vb-link">Watch the 20-sec demo →</a>
            </div>
            <div className="vb-hero-meta">
              <span>Free forever tier</span>
              <span>·</span>
              <span>2-min setup</span>
              <span>·</span>
              <span>Cancel in one click</span>
            </div>
            <div className="vb-hero-trust">
              <span className="vb-trust-mark">N</span>
              <span>Built by a <strong>Notion Services Partner</strong> who talks to 200+ power users a month.</span>
            </div>
          </div>

          <div className="vb-console">
            <div className="vb-console-head">
              <div className="vb-console-title"><span className="vb-dot" /> VB_CAPTURE_CONSOLE</div>
              <span style={{ color: "var(--vb-mocha-light)" }}>listening…</span>
            </div>
            <div className="vb-console-line"><span className="lbl">status</span><span className="val ok">● recording</span></div>
            <div className="vb-console-line"><span className="lbl">workspace</span><span className="val">Notion · Your second brain</span></div>
            <div className="vb-console-bars">
              {bars.map((_, i) => (
                <span key={i} className="vb-bar" style={{ animationDelay: `${i * 0.05}s` }} />
              ))}
            </div>
            <div className="vb-console-line"><span className="lbl">heard</span><span className="val">"Reflecting on this week — the team showed up when I couldn't…"</span></div>
            <div className="vb-console-line"><span className="lbl">intent</span><span className="val vb-cursor">journal entry · 96%</span></div>
            <div className="vb-console-line"><span className="lbl">routed</span><span className="val ok">→ Notes DB · saved · undo 10s</span></div>
          </div>
        </div>

        {/* HERO IMAGE — product screenshot / mockup */}
        <div className="vb-container" style={{ marginTop: 56 }}>
          <div className="vb-img-placeholder" style={{ aspectRatio: '16/9', maxHeight: 520 }}>
            <div className="vb-ph-icon">🖼️</div>
            <div className="vb-ph-label">Hero product screenshot</div>
            <div className="vb-ph-meta">The app in action — recording UI + routing result side by side. 16:9, max 1920×1080.</div>
          </div>
        </div>
      </header>

      {/* STRIP — destination roadmap */}
      <section className="vb-strip">
        <div className="vb-container vb-strip-row">
          <span className="vb-chip active">● Notion · live today</span>
          <span className="vb-chip">Google Docs · next</span>
          <span className="vb-chip">OneNote · next</span>
          <span className="vb-chip">Obsidian · next</span>
          <span className="vb-strip-caption">Same engine, more destinations</span>
        </div>
      </section>

      {/* PROBLEM — §2 */}
      <section className="vb-section">
        <div className="vb-container">
          <div className="vb-section-head">
            <span className="vb-eyebrow">The problem</span>
            <h2 className="vb-h2">You built your second brain. <em>You're still typing into it.</em></h2>
          </div>
          <div className="vb-grid-3">
            <div className="vb-card">
              <span className="vb-card-num">01</span>
              <h3>You've got 47 unprocessed voice memos on your phone.</h3>
              <p>Three were journal entries. Two were tasks. The rest blurred together. None of them made it to Notion.</p>
            </div>
            <div className="vb-card">
              <span className="vb-card-num">02</span>
              <h3>Capture costs you 90 seconds. Every. Single. Time.</h3>
              <p>Open Notion. Find the right database. Create a page. Title it. Tag it. Type it out — by which point the thought is already half-gone.</p>
            </div>
            <div className="vb-card">
              <span className="vb-card-num">03</span>
              <h3>Every "shortcut" forces a tradeoff.</h3>
              <p>Notion AI stays on the current page. Notis sends to one preset. AudioPen lives in a silo. None of them know your Notes DB from your Tasks DB.</p>
            </div>
          </div>

          <p style={{ fontFamily: "var(--vb-serif)", fontSize: "1.6rem", fontStyle: "italic", textAlign: "center", marginTop: 64, color: "var(--vb-bark)", maxWidth: 760, marginLeft: "auto", marginRight: "auto" }}>
            VoiceBridge is the missing voice layer for the workspace you already built.
          </p>

        </div>
      </section>

      {/* INSIGHT — §3 */}
      <section className="vb-section" style={{ background: "var(--vb-cream-2)" }}>
        <div className="vb-container" style={{ maxWidth: 760, textAlign: "center" }}>
          <span className="vb-eyebrow">The insight</span>
          <h2 className="vb-h2" style={{ marginTop: 14 }}>You don't need another <em>transcription app.</em></h2>
          <p style={{ color: "var(--vb-bark-soft)", marginTop: 24, fontSize: "1.1rem" }}>
            You already built the perfect second brain — for a keyboard. The problem isn't capture. It's <em>routing</em>. Knowing this thought is a journal entry, dated today, that belongs in your Notes DB with a mood tag of <em>processing</em>.
          </p>
          <hr style={{ width: 80, border: 0, borderTop: "1px solid var(--vb-rust)", margin: "48px auto 32px" }} />
          <p style={{ fontFamily: "var(--vb-serif)", fontStyle: "italic", fontSize: "1.9rem", lineHeight: 1.25, color: "var(--vb-bark)" }}>
            Your databases know what they want. Your voice doesn't reach them.
          </p>
          <hr style={{ width: 80, border: 0, borderTop: "1px solid var(--vb-rust)", margin: "32px auto 0" }} />
        </div>
      </section>

      {/* MEET VOICEBRIDGE — §4 */}
      <section className="vb-section">
        <div className="vb-container">
          <div className="vb-section-head" style={{ textAlign: "center", margin: "0 auto 56px" }}>
            <span className="vb-eyebrow">The fix</span>
            <h2 className="vb-h2">Three things no other voice tool does. <em>Together.</em></h2>
            <p style={{ color: "var(--vb-bark-soft)", marginTop: 18, fontSize: "1.05rem" }}>
              Connect Notion once. We read your databases on the way in, classify your voice on the way out, and land each thought where it belongs — title, date, and content already filled.
            </p>
          </div>
          <div className="vb-grid-3">
            <div className="vb-card">
              <span className="vb-card-num">READS YOUR SCHEMA</span>
              <h3>It knows your databases.</h3>
              <p>We read your Notion schema on connect. Title, date, content, status — filled from your speech. No prompt to write.</p>
            </div>
            <div className="vb-card">
              <span className="vb-card-num">ROUTES BY INTENT</span>
              <h3>It knows where each thought goes.</h3>
              <p>One voice note → journal vs note vs task vs idea → lands in your mapped database. Confidence chip and 10-second undo on every save.</p>
            </div>
            <div className="vb-card">
              <span className="vb-card-num">SETS UP IN 2 MINUTES</span>
              <h3>No Zap. No script. No consultant.</h3>
              <p>Map your databases once in a UI built for non-developers. Done in the time it takes to make coffee.</p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS — §5 */}
      <section className="vb-section" id="how" style={{ background: "var(--vb-paper)" }}>
        <div className="vb-container">
          <div className="vb-section-head" style={{ textAlign: "center", margin: "0 auto 56px" }}>
            <span className="vb-eyebrow">How it works</span>
            <h2 className="vb-h2">Three steps. One voice note. <em>The right database.</em></h2>
          </div>
          <div className="vb-pipeline" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            <div className="vb-step">
              <div className="vb-step-num">01</div>
              <h3>Hit record. Say it.</h3>
              <p>Open the browser, tap record, talk like you'd talk to your journal. Full sentences or half-formed thoughts — both work.</p>
            </div>
            <div className="vb-step">
              <div className="vb-step-num">02</div>
              <h3>We figure out what it is.</h3>
              <p>Journal entry, note, task, or idea — classified in seconds. Title, summary, and date pulled from your words. No prompt to write.</p>
            </div>
            <div className="vb-step">
              <div className="vb-step-num">03</div>
              <h3>It lands where it belongs.</h3>
              <p>Filed in the Notion database you mapped, title and date already done. One tap to open the page. Ten seconds to undo.</p>
            </div>
          </div>


          {/* Demo moment — inverted bark band */}
          <div style={{ background: "var(--vb-bark)", color: "var(--vb-cream)", borderRadius: 18, padding: "64px 40px", marginTop: 64, textAlign: "center" }}>
            <span className="vb-eyebrow" style={{ color: "var(--vb-ember)" }}>The demo moment</span>
            <p style={{ fontFamily: "var(--vb-mono)", fontSize: "0.95rem", color: "var(--vb-cream)", marginTop: 24, maxWidth: 720, margin: "24px auto 0", opacity: 0.92 }}>
              <span className="vb-cursor">"Reflecting on this week — the team showed up when I couldn't, and I want to remember that feeling next time I doubt the people I'm building with."</span>
            </p>
            <div style={{ display: "inline-flex", gap: 8, marginTop: 32, padding: "10px 18px", border: "1px solid var(--vb-ember)", borderRadius: 8, fontFamily: "var(--vb-mono)", fontSize: "0.8rem", color: "var(--vb-cream)" }}>
              Notes DB · Journal entry · 96% confidence
            </div>
            <div style={{ marginTop: 12, fontFamily: "var(--vb-mono)", fontSize: "0.78rem", color: "var(--vb-cream)", opacity: 0.85 }}>
              Saved · Open in Notion ↗ · Undo (10s)
            </div>


            <p style={{ fontFamily: "var(--vb-serif)", fontSize: "1.6rem", lineHeight: 1.3, marginTop: 40, maxWidth: 680, marginLeft: "auto", marginRight: "auto" }}>
              One voice note. Filed as a journal entry. Title, date, and content already in your Notes DB. <em>You never opened Notion.</em>
            </p>
          </div>

          <div style={{ textAlign: "center", marginTop: 56 }}>
            <a href="#cta" className="vb-btn vb-btn-primary">Start free — no card</a>
            <p style={{ fontFamily: "var(--vb-mono)", fontSize: "0.72rem", color: "var(--vb-mocha)", marginTop: 14, textTransform: "uppercase", letterSpacing: "0.12em" }}>
              3 voice notes a day, free forever · Connect Notion in 30 seconds
            </p>
          </div>
        </div>
      </section>

      {/* COMPARE / QUADRANT — §6 */}
      <section className="vb-section" id="compare">
        <div className="vb-container">
          <div className="vb-section-head">
            <span className="vb-eyebrow">How we compare</span>
            <h2 className="vb-h2">The <em>empty</em> quadrant.</h2>
            <p style={{ color: "var(--vb-bark-soft)", marginTop: 18 }}>
              Plot every voice tool on two axes: does it read your database schema, and does it route by intent? Three quadrants are crowded. Top-left is empty. That's where we live.
            </p>
          </div>

          <div className="vb-quad-wrap">
            <div className="vb-quad">
              <span className="vb-quad-axis vb-axis-top">Routes by intent</span>
              <span className="vb-quad-axis vb-axis-bottom">Single destination</span>
              <span className="vb-quad-axis vb-axis-left">Reads schema</span>
              <span className="vb-quad-axis vb-axis-right">Schema-blind</span>
              <div className="vb-point vb-us" style={{ left: "25%", top: "26%" }}>
                <span className="vb-point-dot" /><span>VoiceBridge</span>
              </div>
              <div className="vb-point" style={{ left: "70%", top: "68%" }}>
                <span className="vb-point-dot" /><span>Notion AI</span>
              </div>
              <div className="vb-point" style={{ left: "32%", top: "78%" }}>
                <span className="vb-point-dot" /><span>Notis</span>
              </div>
              <div className="vb-point" style={{ left: "78%", top: "82%" }}>
                <span className="vb-point-dot" /><span>AudioPen</span>
              </div>
            </div>

            <div>
              <table className="vb-table" style={{ marginTop: 24 }}>
                <thead>
                  <tr><th></th><th className="vb-us-col">VoiceBridge</th><th>Notis</th><th>Notion AI</th><th>AudioPen</th></tr>
                </thead>
                <tbody>
                  <tr><td>Price</td><td className="vb-us-col">$12/mo flat</td><td>$16–20/mo</td><td>bundled in Business plan</td><td>$8.25/mo</td></tr>
                  <tr><td>Reads your schema</td><td className="vb-us-col"><span className="vb-check">✓</span></td><td><span className="vb-cross">✕</span></td><td>current page only</td><td><span className="vb-cross">✕</span></td></tr>
                  <tr><td>Routes by intent</td><td className="vb-us-col"><span className="vb-check">✓</span></td><td>one preset</td><td><span className="vb-cross">✕</span></td><td><span className="vb-cross">✕</span></td></tr>
                  <tr><td>Fills title + date + content</td><td className="vb-us-col"><span className="vb-check">✓</span></td><td>title only</td><td>if you prompt</td><td>title only</td></tr>
                  <tr><td>Undo + confidence</td><td className="vb-us-col"><span className="vb-check">✓</span></td><td><span className="vb-cross">✕</span></td><td>manual edit</td><td><span className="vb-cross">✕</span></td></tr>
                  <tr><td>Beyond Notion</td><td className="vb-us-col"><span className="vb-check">✓ on the roadmap</span></td><td><span className="vb-cross">✕</span></td><td><span className="vb-cross">✕</span></td><td><span className="vb-cross">✕</span></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <p style={{ fontFamily: "var(--vb-serif)", fontStyle: "italic", fontSize: "1.3rem", textAlign: "center", marginTop: 48, color: "var(--vb-mocha)", maxWidth: 820, marginLeft: "auto", marginRight: "auto" }}>
            We're the only voice tool that reads your databases on the way in <em>and</em> routes by intent on the way out.
          </p>
        </div>
      </section>

      {/* PLATFORM ROADMAP — §7 */}
      <section className="vb-section">
        <div className="vb-container">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 56, alignItems: "start" }}>
            <div>
              <span className="vb-eyebrow">The platform play</span>
              <h2 className="vb-h2" style={{ marginTop: 14 }}>One engine. <em>Every note-taker</em> you already use.</h2>
              <p style={{ color: "var(--vb-bark-soft)", marginTop: 18 }}>
                VoiceBridge isn't a Notion accessory. The multi-destination adapter was built into the codebase from day one. Notion ships first because that's where the highest-friction routing problem lives. The same engine ships to Google Docs, OneNote, and Obsidian next.
              </p>
            </div>
            <div className="vb-timeline">
            <div className="vb-tl-item">
              <span className="vb-tl-quarter">Now · MVP</span>
              <h4>Notion</h4>
              <p>Schema-aware capture, intent routing across your databases, no-code mapping, undo + confidence on every save.</p>
            </div>
            <div className="vb-tl-item">
              <span className="vb-tl-quarter">Next</span>
              <h4>Google Docs · OneNote · Obsidian</h4>
              <p>Same engine, same UX, plugged into the adapter we already shipped.</p>
            </div>
            <div className="vb-tl-item">
              <span className="vb-tl-quarter">Later</span>
              <h4>Workspace-graph awareness</h4>
              <p>Relations, rollups, and properties beyond title / date / content. Your full second brain, voice-addressable.</p>
            </div>
            </div>
          </div>


          <p style={{ fontFamily: "var(--vb-serif)", fontSize: "1.5rem", textAlign: "center", marginTop: 64, color: "var(--vb-bark)", maxWidth: 760, marginLeft: "auto", marginRight: "auto" }}>
            We're building the voice-to-workflow category. We're launching <em>the highest-leverage slice first.</em>
          </p>
        </div>
      </section>

      {/* AUTHORITY — §8 */}
      <section className="vb-section" style={{ background: "var(--vb-cream-2)" }}>
        <div className="vb-container">
          <div className="vb-section-head" style={{ textAlign: "center", margin: "0 auto 56px" }}>
            <span className="vb-eyebrow">Why us, why now</span>
            <h2 className="vb-h2">Built by a Notion Partner. <em>Validated</em> by power users.</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }} className="vb-grid-3">
            <div className="vb-card">
              <span className="vb-card-num">AUTHORITY</span>


              <h3>Hillary Felicidade</h3>
              <p><strong>Notion Services Partner, Consultant, Ambassador, and Creator</strong> — official across all four of Notion's programs. Designs Notion workspaces at the enterprise level. Talks to 200+ power users every month.</p>
              <p style={{ fontFamily: "var(--vb-serif)", fontStyle: "italic", fontSize: "1.1rem", marginTop: 18, color: "var(--vb-bark)" }}>
                "We <em>are</em> Notion power users — solving the friction we feel every day."
              </p>
            </div>
            <div className="vb-card">
              <span className="vb-card-num" style={{ color: "var(--vb-rust)", fontSize: "2.4rem", fontFamily: "var(--vb-serif)", fontStyle: "italic" }}>"</span>
              <p style={{ fontFamily: "var(--vb-serif)", fontSize: "1.25rem", lineHeight: 1.4, color: "var(--vb-bark)" }}>
                In a perfect voice-to-notes workflow it'd be something very similar — but with less friction. Sending it to Notion directly is exactly the direction I'd want.
              </p>
              <p style={{ fontFamily: "var(--vb-mono)", fontSize: "0.78rem", color: "var(--vb-bark-soft)", marginTop: 18, textTransform: "uppercase", letterSpacing: "0.12em" }}>
                — Ahnaf · automation builder · waitlist respondent
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING — §9 */}
      <section className="vb-section" id="pricing">
        <div className="vb-container">
          <div className="vb-section-head" style={{ textAlign: "center", margin: "0 auto 56px" }}>
            <span className="vb-eyebrow">Pricing</span>
            <h2 className="vb-h2">Start free. <em>Upgrade</em> when it pays for itself.</h2>
          </div>
          <div className="vb-founders-banner">
            <div>
              <strong>First 100 founders: 3 months of Pro for $19.</strong>
              <small>Then $12/mo locked forever · 47 seats left</small>
            </div>
            <a href="#cta" className="vb-btn vb-btn-primary" style={{ background: "var(--vb-rust)" }}>Claim a seat →</a>
          </div>
          <div className="vb-pricing">
            <div className="vb-price-card">
              <span className="vb-eyebrow">Free</span>
              <div className="vb-price-amount">$0<small> / month</small></div>
              <p style={{ color: "var(--vb-bark-soft)", fontSize: ".95rem" }}>Try it on 3 thoughts a day. No card.</p>
              <ul>
                <li>3 voice notes / day</li>
                <li>2-min cap per note</li>
                <li>7-day history</li>
                <li>Notion routing</li>
                <li>Schema-aware + intent routing</li>
              </ul>
              <a href="#cta" className="vb-btn vb-btn-ghost">Start free →</a>
            </div>
            <div className="vb-price-card featured">
              <span className="vb-price-tag">Most popular</span>
              <span className="vb-eyebrow">Pro</span>
              <div className="vb-price-amount">$12<small> / month</small></div>
              <p style={{ color: "var(--vb-mocha-light)", fontSize: ".95rem" }}>Capture every thought, every day.</p>
              <ul>
                <li>200 minutes of voice / month</li>
                <li>Full history</li>
                <li>Multi-DB intent routing</li>
                <li>Undo + confidence chip</li>
                <li>Priority support</li>
              </ul>
              <a href="#cta" className="vb-btn vb-btn-primary" style={{ background: "var(--vb-ember)", color: "var(--vb-bark)" }}>Start free, upgrade anytime →</a>
            </div>
            <div className="vb-price-card">
              <span className="vb-eyebrow">Founders' Access</span>
              <div className="vb-price-amount">$19<small> / 3 months</small></div>
              <p style={{ color: "var(--vb-bark-soft)", fontSize: ".95rem" }}>Lock in $12/mo forever + shape what ships next.</p>
              <ul>
                <li>3 months of Pro</li>
                <li>Early access to Google Docs, OneNote, Obsidian</li>
                <li>Founders-only Discord</li>
                <li>$12/mo locked in afterward</li>
                <li>Limited — 100 seats</li>
              </ul>
              <a href="#cta" className="vb-btn vb-btn-ghost">Claim Founders' Access →</a>
            </div>
          </div>
          <p style={{ fontFamily: "var(--vb-mono)", fontSize: "0.75rem", color: "var(--vb-bark-soft)", textAlign: "center", marginTop: 32, textTransform: "uppercase", letterSpacing: "0.12em" }}>
            $96/year (save $48) · No card to start free · Cancel Pro in one click · Founders' is one-time, no auto-renew
          </p>
        </div>
      </section>

      {/* FAQ — §10 */}
      <section className="vb-section" id="faq">
        <div className="vb-container">
          <div className="vb-section-head" style={{ textAlign: "center", margin: "0 auto 56px" }}>
            <span className="vb-eyebrow">FAQ</span>
            <h2 className="vb-h2">The questions power users <em>actually</em> ask.</h2>
          </div>
          <div className="vb-faq">
            {[
              ["Do you store my recordings?", "Transcripts and metadata are stored so you can search and edit. Audio is deleted right after transcription — unless you opt into the 7-day audio history (Pro only). We never sell or share your data. Full policy in the footer."],
              ["Isn't this just Notion AI?", "Notion AI summarizes the page you're already on, doesn't choose which database your thought belongs in, and bills per credit on top of a $20/mo base. VoiceBridge routes by intent across all your databases, fills the schema, and charges a flat $12."],
              ["Aren't you just a Notion tool?", "Notion is the first integration, not the only one. The multi-destination adapter shipped on day one; Google Docs, OneNote, and Obsidian run on the same engine and ship next. Notion is first because the routing problem is biggest there."],
              ["How does it know which database to use?", "Map your databases once on connect — a two-minute, no-code setup. Gemini classifies each voice note by intent and routes it to the mapped destination. A confidence chip and a 10-second undo land on every save, so trust isn't blind."],
              ["Is there a mobile app?", "The web app already works great in mobile Safari and Chrome — record on your phone, route to Notion, done. A native iOS app is on the roadmap once the web flow is validated with paid users."],
              ["What if I don't use Notion?", "Today the MVP needs Notion. If you live in Google Docs, OneNote, or Obsidian, join the waitlist — we prioritize the next adapter by demand."],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA — §11 */}
      <section className="vb-cta" id="cta">
        <div className="vb-container">
          <span className="vb-eyebrow" style={{ color: "var(--vb-ember)" }}>Ready?</span>
          <h2>Connect Notion. File your <em>first thought</em> in 2 minutes.</h2>
          <p>Free forever tier — 3 voice notes a day, no card. The next thought you have, file it without typing.</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <a href="#" className="vb-btn vb-btn-primary">Start free — no card</a>
          </div>
          <p style={{ fontFamily: "var(--vb-mono)", fontSize: "0.72rem", color: "var(--vb-cream)", opacity: 0.7, marginTop: 24, textTransform: "uppercase", letterSpacing: "0.12em" }}>
            Cancel anytime · No data sold, ever · Built by a Notion Services Partner
          </p>
        </div>
      </section>

    </div>
  );
}
