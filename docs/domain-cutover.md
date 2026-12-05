# Retiring Vercel: moving faziz-dev.com redirects to Netlify

farisaziz.com is canonical and served by the Netlify project `faris-aziz`.
The old domain, faziz-dev.com and www.faziz-dev.com, still points at a Vercel
project whose only job is a 301 to farisaziz.com. This runbook moves that job
to Netlify so the Vercel project can be deleted.

Do the steps in order. Leave DNS and Vercel alone until step 3 passes.

## What the site already does

`apps/web/src/lib/host-redirects.ts` builds rules for the old hosts and for
`faris-aziz.netlify.app`. `integrations/host-redirects.ts` puts those rules at
the top of the deploy's `_redirects`:

- Every built page goes straight to its trailing-slash URL
  (`faziz-dev.com/talks` → `https://farisaziz.com/talks/`), one 301.
- Retired paths go straight to their replacement
  (`faziz-dev.com/consulting` → `https://farisaziz.com/services/`).
- Anything else keeps its path and query string. So `/llms.txt` lands on the
  file, and an unknown path ends in a real 404 on farisaziz.com.

The rules match exact hostnames only. Deploy Previews
(`deploy-preview-N--faris-aziz.netlify.app`), branch deploys
(`main--faris-aziz.netlify.app`) and deploy permalinks never match.

`apps/web/scripts/check-live-routes.mjs` checks all of this hop by hop.

## 0. Before you start

- **Renew faziz-dev.com at GoDaddy.** It expires on 2027-01-07. Google wants
  the redirects kept for at least 180 days after a Change of Address, and
  QR codes on printed slides point at faziz-dev.com/connect. Turn on
  auto-renew.
- Export the DNS zone (Netlify → Domains → faziz-dev.com → DNS records), so
  you have a copy to compare against afterwards.

## 1. Deploy the rules

Merge the PR to `main`. Netlify deploys production. Then run:

```sh
node apps/web/scripts/check-live-routes.mjs
```

Expected at this point:

- farisaziz.com checks pass, including `/consulting` → `/services/` in one hop.
- `faris-aziz.netlify.app/about/` → `https://farisaziz.com/about/` in one hop.
- `main--faris-aziz.netlify.app` still answers 200.
- faziz-dev.com rows still show `[Vercel]` and 2–3 hops. That is fine for now.

## 2. Attach the old hosts to the Netlify project

Netlify → Projects → faris-aziz → Domain management → Add a domain alias:

1. `faziz-dev.com`
2. `www.faziz-dev.com`

The zone is already on Netlify DNS (NS1 nameservers). If Netlify asks to add
or change DNS records while you add the aliases, **decline for now**. Records
change in step 4. Then open the zone and compare it with your export. If
Netlify replaced the Vercel records anyway, you are at step 4 already. Run the
step 5 checks now, and roll back (below) if any fail.

## 3. Test the Netlify path before DNS moves

Run this while DNS still points at Vercel. It pins the old hosts to Netlify's
load balancer and skips the certificate check, because Netlify can't issue a
certificate until DNS points at it:

```sh
node apps/web/scripts/check-live-routes.mjs --legacy-only --resolve 75.2.60.5
```

Every faziz-dev.com row should now show `[Netlify]`, one 301, and the final
URL on farisaziz.com. Stop here if any row fails.

## 4. Switch DNS (Netlify → Domains → faziz-dev.com → DNS records)

Change exactly two records:

| Name | Delete | Add |
|---|---|---|
| `faziz-dev.com` | `A 76.76.21.21` (Vercel) | `NETLIFY` record → `faris-aziz.netlify.app` (or `A 75.2.60.5`) |
| `www.faziz-dev.com` | `CNAME cname.vercel-dns.com` | `NETLIFY` record → `faris-aziz.netlify.app` (or `CNAME faris-aziz.netlify.app`) |

**Keep everything else as it is.** As of 2026-12-05 that includes:

- Mail: `MX 0 fazizdev-com01c.mail.protection.outlook.com`,
  `autodiscover` CNAME, SPF `v=spf1 include:secureserver.net -all`, the
  `NETORGFT7899290.onmicrosoft.com` TXT.
- Resend: `resend._domainkey` TXT, `send` MX and SPF TXT.
- Short.io: `link` CNAME `cname.short.io`.
- Verification: `google-site-verification=…` TXT on the apex. Search Console
  needs it for the Change of Address.

Then go to Netlify → faris-aziz → Domain management → HTTPS → Verify DNS
configuration → Provision certificate. Wait until the certificate covers
both old hosts.

## 5. Verify on real DNS

```sh
dig +short faziz-dev.com A        # no longer 76.76.21.21
dig +short www.faziz-dev.com CNAME
node apps/web/scripts/check-live-routes.mjs
```

Every row should pass, with `[Netlify]` on every hop. Also check by hand in a
private browser window: `https://faziz-dev.com/connect` (the slide QR target),
`https://www.faziz-dev.com/slides/caching-payloads-dark-arts/`, and
`http://faziz-dev.com/talks` (Netlify upgrades HTTP to HTTPS first, so
expect two hops there).

In Search Console, open the faziz-dev.com property → Settings → Change of
Address. It should still say the move is in progress. URL Inspection on
`https://faziz-dev.com/about/` should show the redirect.

## 6. Retire Vercel

Wait at least 48 hours after step 5, so old DNS answers have expired.

1. Vercel → the faziz-dev project → Settings → Domains → remove
   `faziz-dev.com` and `www.faziz-dev.com`. The domain is registered at
   GoDaddy, so this removes nothing outside Vercel.
2. Check step 5 again.
3. Vercel → the project → Settings → Git → Disconnect. It still builds every
   push and posts a failing "Vercel" check on PRs. A failed build never
   replaces the live deployment, so this is noise until now.
4. Delete the Vercel project, or pause it first if you want a fallback for a
   week.

Do not delete the faziz-dev.com Search Console property or its verification
TXT record.

## Rolling back

Before step 4, delete the two domain aliases. Nothing else changed.

After step 4, put back `A 76.76.21.21` and `CNAME cname.vercel-dns.com`
while the Vercel project still exists.
