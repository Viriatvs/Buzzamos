# Buzzamos on Hetzner with Cloudflare

This setup is for buzzamos.party on the same host as SurfScan. It publishes only TCP 443 and keeps the existing port 80 listener untouched. Use Docker Compose 2.24.4 or newer. Run the commands from ~/apps/Buzzamos after transferring the updated files. Keep this Compose project separate from SurfScan.

## Updating an existing installation

Run `bash ~/apps/Buzzamos/scripts/update-buzzamos.sh` as the account that owns the checkout. The script pulls main, checks the production configuration, builds the game, recreates the game and Nginx containers and checks the public health endpoint. PostgreSQL and Redis keep their volumes. Schedule updates between matches because sockets reconnect and the waiting queue clears.

If a step fails, the script stops without rolling back. Check the status with `docker compose -p buzzamos -f docker-compose.yml -f docker-compose.hetzner.yml ps` from the project directory. After correcting the problem, rerun the update script.

## 1. Prepare the server

Check that TCP 443 is still free and the Compose version supports the production overlay.

```bash
cd ~/apps/Buzzamos
docker compose version
ss -ltn 'sport = :443'
umask 077
install -d -m 700 /etc/buzzamos/tls
```

For a fresh deployment the following creates a random database password only if .env does not already exist. It will never print that password. If you have an existing .env, preserve its contents and add any missing variables. Never change POSTGRES_PASSWORD on an initialized database without updating the database itself.

```bash
if [ ! -e .env ]; then
  dbpass=$(openssl rand -hex 32) && printf 'POSTGRES_PASSWORD=%s\n' "$dbpass" > .env
  unset dbpass
fi
chmod 600 .env
nano .env
```

Set BUZZ_ADMIN_PASSWORD to a unique random password of at least 16 characters, saved in your password manager. Alphanumeric characters avoid Compose interpolation. Keep POSTGRES_PASSWORD separate. Set BUZZ_MAX_ROOMS=100 or a smaller initial budget for a shared machine. The overlay supplies PUBLIC_URL=https://buzzamos.party automatically. Never commit .env or certificates.

## 2. Configure Cloudflare for buzzamos.party only

1. Under SSL/TLS → Origin Server, [create an Origin CA certificate](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/) for buzzamos.party and *.buzzamos.party. Select PEM format. Save the certificate and matching private key on the server in the files below. Include their BEGIN and END lines. Keep the key private.
2. On that same zone enable [global Authenticated Origin Pulls](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/set-up/global/). Nginx verifies that the request comes through Cloudflare before forwarding the visitor IP. The global certificate authenticates the Cloudflare network, not an individual account.
3. Enable **Always Use HTTPS** at Cloudflare. Plain HTTP must redirect at the edge because port 80 belongs to SurfScan. Enable WebSockets. Avoid cache rules that cache /admin, /socket.io or /api responses.
4. Only after installing the origin certificate, use **Full (strict)** so Cloudflare validates the certificate. Keep SurfScan's settings unchanged.

```bash
nano /etc/buzzamos/tls/origin.pem
nano /etc/buzzamos/tls/origin.key
chmod 600 /etc/buzzamos/tls/origin.key
curl -fsS https://developers.cloudflare.com/ssl/static/authenticated_origin_pull_ca.pem -o /etc/buzzamos/tls/cloudflare-pull-ca.pem
openssl x509 -in /etc/buzzamos/tls/cloudflare-pull-ca.pem -noout -subject
openssl x509 -in /etc/buzzamos/tls/origin.pem -noout -dates -ext subjectAltName
```

## 3. Start the stack and publish DNS

In the Hetzner firewall allow inbound TCP 443 from [Cloudflare's published IP ranges](https://www.cloudflare.com/ips/). Keep those ranges current. Leave the existing rules intact. Do not expose ports 3000, 5432 or 6379 for Buzzamos.

Use both Compose files for all production commands. The base file alone publishes the game port. The helper below lasts for the current shell.

```bash
buzz() { docker compose -f docker-compose.yml -f docker-compose.hetzner.yml "$@"; }
buzz config --quiet && buzz up -d --build --wait
buzz ps
buzz exec nginx nginx -t
```

In the buzzamos.party DNS zone, set a **proxied** A record for @ to the Hetzner server's IPv4 address. SurfScan's screenshot showed 91.99.114.109. Confirm this matches the server before publishing. Optionally add a proxied www CNAME to buzzamos.party. The www hostname redirects to the apex. Check Cloudflare's edge certificate is active and Full (strict) is enabled.

```bash
curl -I http://buzzamos.party/
curl -fsS https://buzzamos.party/health
curl -I https://buzzamos.party/admin/capacity/
```

Expect an HTTPS redirect, {"ok":true}, and HTTP 401 without credentials. Sign in at https://buzzamos.party/admin with username admin and your BUZZ_ADMIN_PASSWORD. Create a test room and join from a phone. Direct HTTPS requests to the server IP without Cloudflare's client certificate should fail.

For troubleshooting run `buzz logs --tail 60 nginx game` locally. Keep logs and environment settings private. To stop only this project use `buzz stop`. Keep the database volume. After replacing a certificate, run `buzz exec nginx nginx -t && buzz exec nginx nginx -s reload`.
