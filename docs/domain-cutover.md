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
node apps/web/scripts/check-live-routes.mjs --before-cutover
```

It should exit 0. That means:

- farisaziz.com checks pass, including `/consulting` → `/services/` in one hop.
- `faris-aziz.netlify.app` answers a 301 to farisaziz.com on its first
  response for `/` (the server-rendered home page), `/about/`, an unknown
  path (the server-rendered short-path route) and a Markdown request. This
  is the same rule type the old hosts use, so it proves Netlify applies the
  host rules before the server function and the edge function.
- `main--faris-aziz.netlify.app` still answers 200.

Stop here if it fails. Nothing outside Netlify has changed yet, so reverting
the PR is the whole rollback.

## 2. Attach the old hosts to the Netlify project

Treat this step as the start of the cutover. On a Netlify DNS zone, adding an
alias can create `NETLIFY` records by itself, and visitors move as soon as it
does, possibly before a certificate exists. Do steps 2 to 5 in one sitting.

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

Netlify may already have done this in step 2. Either way, the end state is
exactly two changed records:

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
both old hosts. Check it without `-k`:

```sh
curl -sSI https://faziz-dev.com/ | head -3
curl -sSI https://www.faziz-dev.com/ | head -3
```

Both should print a 301 from Netlify with no certificate error. If the
certificate isn't issued within an hour, roll back.

## 5. Verify on real DNS

```sh
dig +short faziz-dev.com A        # no longer 76.76.21.21
dig +short www.faziz-dev.com CNAME
node apps/web/scripts/check-live-routes.mjs
```

It should exit 0. Every faziz-dev.com row asserts that Netlify answered the
first hop, so a Vercel answer from a cached DNS record fails the row. Run it
again after a few hours if it does. Also check by hand in a
private browser window: `https://faziz-dev.com/connect` (the slide QR target),
`https://www.faziz-dev.com/slides/caching-payloads-dark-arts/`, and
`http://faziz-dev.com/talks` (Netlify upgrades HTTP to HTTPS first, so
expect two hops there).

In Search Console, open the faziz-dev.com property → Settings → Change of
Address. It should still say the move is in progress. URL Inspection on
`https://faziz-dev.com/about/` should show the redirect.

## 6. Retire Vercel

Vercel is the rollback, so keep it live and untouched for two weeks after
step 5. Don't remove its domains and don't pause it: a paused project answers
503, and re-attaching domains takes its own verification. The one exception is
the Git integration. Disconnecting it now is safe (Vercel → the project →
Settings → Git → Disconnect). It builds every push and posts a failing
"Vercel" check on PRs. A failed build never replaces the live deployment.

After two weeks with step 5 still passing:

1. Vercel → the project → Settings → Domains → remove `faziz-dev.com` and
   `www.faziz-dev.com`. The domain is registered at GoDaddy, so this removes
   nothing outside Vercel.
2. Run the step 5 checks again.
3. Delete the Vercel project.

Do not delete the faziz-dev.com Search Console property or its verification
TXT record.

## Rolling back

This works until step 6 removes the domains from Vercel.

1. In the faziz-dev.com zone, delete the `NETLIFY` records for `faziz-dev.com`
   and `www.faziz-dev.com`. A generated `NETLIFY` record blocks a conflicting
   A or CNAME record, and it can survive removing the alias, so delete it
   by hand.
2. Add back `A 76.76.21.21` on the apex and `CNAME cname.vercel-dns.com` on
   `www`, exactly as in your export.
3. Remove the two domain aliases from the Netlify project.
4. Check that Vercel answers again, with a valid certificate:
   `curl -sSI https://faziz-dev.com/ | grep -i server` should say Vercel.

The PR's rules can stay deployed. They only act on hosts attached to the
Netlify project.
