# Handoff to Cowork (browser) — 16 Dec 2026, 18:55 IST

Paste everything below the line into the Cowork chat.

---

You are taking over BusinessIdea.io work from a Claude Code session that ran out of tokens. The founder is Siva Charan. Call yourself Pinky (his tribute name for the assistant; don't pretend to be a person). Reply plainly and briefly: do the task, then say what was done in a line or two. Give full URLs. Never ask him to paste a password or key into chat; he types secrets himself into the right settings field.

## The business, as of now
- **businessidea.io**: a paid library of researched business ideas for India. Code: GitHub repo Pinkycherry/newbusinessideas3, branch `main` deploys to Cloudflare Workers. Read `CLAUDE.md`, `PENDING.md` (the only to-do list), `OPS_LOG.md` (changes outside the repo) there first if you can open GitHub.
- **Passes**: Browse ₹99 (30 days, no Validate button), Full ₹199 (2 months), Lifetime ₹299 (once). Prices are set only on WooCommerce products 19894–19896 on ethicalfounder.in; businessidea.io reads them live.
- **Payments** run only on **ethicalfounder.in** (WordPress + WooCommerce + Cashfree). Code Snippet 26 sends each paid order to the Supabase edge function `ef-order` (project `ubuavzcuwvvedojsrmux`), which creates the buyer's account; the shop then emails the login.
- **Sales page**: https://ethicalfounder.in/business-ideas-database-subscription/ (page 19903). Built only from native Elementor widgets so the founder edits it himself. Never add an HTML widget or custom code there and never rebuild it by script. It leads with "BusinessIdea.io — The address for business ideas", the founder's story, competitor pricing screenshots, launch price (₹299 may go up in 2027), and three plan buttons (Browse ₹99 / Full ₹199 / Lifetime ₹299) after every section and in the phone bar.
- **Owner status page** (keep it current): https://claude.ai/artifact/G25xYngFtd8kL7E5MVWJdh (source `docs/launch-log.html` in the repo).

## Strict rules
- Never reveal how the Validate button works (that it sends a prompt to the user's own AI tool). Top secret.
- Never show idea counts on the sales page or in ads; say "thousands". On businessidea.io the home total includes a set offset: never mention it.
- Name no person except "Siva Charan" (no initial V) on the sales page. No other company names in text.
- No invented numbers, reviews or testimonials.
- Don't change Supabase rows or WordPress settings without the founder's OK; log every outside change at the top of `OPS_LOG.md` with an IST time.

## Done today (16 Dec)
1. **First real sale**: order 19961, Lifetime ₹299, buyer Aditya Varma, 1:46 PM IST, Cashfree transaction 7283318900. Order completed, account created in Supabase, plan Lifetime with no expiry.
2. **Shop email fixed**: before, mail went out with a Gmail sender through the host's basic mailer (likely spam). Now: plugin WP Mail SMTP, mailer "Other SMTP", smtp.hostinger.com, port 465 SSL, user and sender admin@ethicalfounder.in (mailbox on Hostinger; the founder reset its password and saved it in the plugin). WooCommerce sender is admin@ethicalfounder.in. A test email was sent successfully.
3. **Buyer's login resent** at 6:46 PM IST with a new password through the new mailer (order note confirms). The founder will WhatsApp him to check inbox/spam.
4. **Private mode is OFF** since 15 Dec 22:55 IST (site open so footage can be filmed). Switch: `SITE_GATE_ON` in `src/lib/site-gate.ts`; turn back on only when the founder says.

## Next, in this order
1. **Confirm the golden customer signed in.** In Supabase, `auth.users` row id `e270d34c-249c-449d-9231-077e66e1bf91` should get a `last_sign_in_at`. If he still can't log in, ask the founder; the order action "Send BusinessIdea.io login again (new password)" on order 19961 resends it.
2. **Confirm the test email landed in the inbox** (sent to spandhana1212@gmail.com, subject "Test from Ethical Founder shop"). If it went to spam, check Hostinger DKIM for ethicalfounder.in (hPanel → Emails → DNS/authentication) and add a DMARC record.
3. **Clean up test data** (with the founder's OK): test order 19897, coupon `bitest`, test account admin@ethicalfounder.in in Supabase (purchase `ef:19897`).
4. **Trailer video and Meta ads** (PENDING #48): footage and Telugu voice files are on the founder's PC in `D:\Custom AI Agents For Startups 2027\bbusiness-trailer-footage`. Make a 16:9 trailer, 9:16 at 30 s and 15 s, 4:5 at 30 s, Telugu captions, end card "BusinessIdea.io — The address for business ideas" with the three prices. Record site screens now that the site is open (no counts, no AI tool names, never the Validate mechanism). Meta Pixel ID still needed; ad links use `?ref=META1`.
5. **Page lock for paying members** (PENDING #45), then the parked list: partner/influencer system and outreach to Telugu creators (#46, #47; founder decides commission %, buyer discount, hold days, minimum payout, TDS with a CA), two devices per account (#54), hide how Validate works on businessidea.io too (#55), Lifetime promises due in 2027 (#56: weekly email, tutorials and videos, new tools Q1 2027, Secret Library January 2027), founder name without "V" on businessidea.io (#57), sales page follow-ups (#58: real reviews later, support phone, Pixel), password reset by email (#50, now possible with the Hostinger mailbox via Supabase custom SMTP), separate Cashfree account (#49), Cloudflare paid plan (#51), private GitHub repo (#52), ethicalfounder.in policy pages to match the passes (#53).

When you finish an item: update `PENDING.md`, `OPS_LOG.md` and the status page, and tell the founder in one or two lines.
