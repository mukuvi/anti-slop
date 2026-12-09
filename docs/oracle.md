# Deploying AntiSlop on an Oracle Cloud instance

This guide assumes **Oracle Cloud Infrastructure (OCI) Compute** with an existing Linux
instance that already runs other projects. The app is a Node.js service; it does not need
an Oracle database.

Two deployment paths are included:

1. **Docker Compose** (recommended). Runs in its own container and port, with its own data
   volume.
2. **Native systemd service**. Runs from `/opt/antislop` behind nginx.

Both are designed to sit next to existing projects without changing them.

> AntiSlop has no built-in user authentication. If the instance is public, put it behind
> nginx Basic Auth, a VPN, or an SSH tunnel. Do not expose port `4320` directly.

## Before you start

- Node 20.19+ if using the native path. Docker handles its own Node runtime.
- A subdomain such as `antislop.example.com` pointing at the instance.
- nginx or another reverse proxy already on the instance.
- SSH access and permission to open ports 80 and 443.
- A parent directory for projects, for example `/srv/projects`.

If your projects already live somewhere else, use that directory instead of moving them.
The container mounts it into `/srv/projects`; the native service uses its real path.

---

## Option A: Docker Compose on the existing instance

### 1. Clone the repository

```sh
sudo mkdir -p /opt/antislop
sudo chown "$USER":"$USER" /opt/antislop
git clone https://github.com/mukuvi/anti-slop.git /opt/antislop
cd /opt/antislop
```

### 2. Prepare the projects directory

```sh
sudo mkdir -p /srv/projects
```

Clone each existing project under `/srv/projects`, or point the mount at the directory you
already use. Do not point it at `/`.

AntiSlop writes `.antislop/` inside a project when you initialise or apply a direction.
The container runs as UID/GID `1000`. Make sure that user can read the projects and write
only where required:

```sh
# If needed, match the container user to the owner of the projects:
sudo chown -R 1000:1000 /srv/projects
```

Or use an ACL that grants UID 1000 write access to `.antislop` directories.

### 3. Configure environment

```sh
cp .env.example .env
```

Edit `.env`. At minimum:

```sh
ANTISLOP_PROVIDER=demo
# or opencode / openai / anthropic / deepseek / gemini / custom
ANTISLOP_MODEL=
ANTISLOP_OPENAI_API_KEY=
```

Do not commit `.env`. It is ignored by git.

Set the host project directory if it is not `/srv/projects`:

```sh
export ANTISLOP_PROJECTS_DIR=/var/www
```

You can put this in a local `.deploy.env` or export it before `docker compose`.

### 4. Start

```sh
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:4320/api/health
```

The API health response should include `"ok": true`. The container binds only to
`127.0.0.1:4320`; nothing is exposed publicly yet.

Set `ANTISLOP_BROWSER_QA=0` in `docker-compose.yml` by default. The image does not include
Chromium. If you need rendered reviews on this instance, see “Playwright” below.

### 5. Put it behind nginx

Copy `deploy/nginx-antislop.conf` to `/etc/nginx/conf.d/antislop.conf`, replace
`antislop.example.com`, and create a password file:

```sh
sudo apt install apache2-utils    # Debian/Ubuntu
sudo htpasswd -c /etc/nginx/.htpasswd-antislop yourname
```

On Oracle Linux:

```sh
sudo dnf install httpd-tools
sudo htpasswd -c /etc/nginx/.htpasswd-antislop yourname
```

Enable and reload:

```sh
sudo nginx -t
sudo systemctl reload nginx
```

Add TLS:

```sh
sudo certbot --nginx -d antislop.example.com
```

The config turns off proxy buffering and gzip for `/`, which matters for the chat SSE
stream. It also protects the UI and API with the same Basic Auth.

### 6. Open only the required ports

In OCI, add ingress rules for `80/tcp` and `443/tcp` to the instance's security list or
network security group. Do **not** open `4320`.

On the host, open the same ports:

```sh
# Ubuntu
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Oracle Linux
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

### 7. Update

```sh
cd /opt/antislop
git pull
docker compose up -d --build
```

The data volume persists provider credentials and settings. Project memory lives in each
project's `.antislop/` directory.

---

## Option B: Native systemd service

Use this if you do not want Docker on the instance.

### 1. Install Node 22

Debian/Ubuntu:

```sh
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Oracle Linux 8/9:

```sh
sudo dnf module reset nodejs -y
sudo dnf module enable nodejs:22 -y
sudo dnf install -y nodejs
```

Check with `node -v`. It must be 20.19 or newer.

### 2. Create a service user and directories

```sh
sudo useradd --system --create-home --home-dir /var/lib/antislop \
  --shell /usr/sbin/nologin antislop
sudo mkdir -p /opt/antislop /srv/projects
sudo chown -R antislop:antislop /opt/antislop /var/lib/antislop
```

Clone the repository:

```sh
sudo -u antislop git clone https://github.com/mukuvi/anti-slop.git /opt/antislop
cd /opt/antislop
sudo -u antislop npm ci
sudo -u antislop npm run build
```

The `antislop` user needs read access to `/srv/projects` and write access to the
`.antislop/` directories it will create. If projects are under `/home/...`, the hardened
unit below blocks `/home`; move them to `/srv/projects` or adjust `ProtectHome`.

### 3. Environment file

```sh
sudo tee /etc/antislop.env >/dev/null <<'EOF'
ANTISLOP_HOST=127.0.0.1
ANTISLOP_PORT=4320
ANTISLOP_HOME=/var/lib/antislop
ANTISLOP_ALLOWED_ROOTS=/srv/projects
ANTISLOP_PROVIDER=demo
ANTISLOP_MODEL=
ANTISLOP_BROWSER_QA=0
EOF
sudo chmod 600 /etc/antislop.env
sudo chown root:root /etc/antislop.env
```

Add provider keys to the same file if needed. Never put them in the repository.

### 4. Install the unit

```sh
sudo cp deploy/antislop.service /etc/systemd/system/antislop.service
sudo systemctl daemon-reload
sudo systemctl enable --now antislop
sudo systemctl status antislop
curl -fsS http://127.0.0.1:4320/api/health
```

Logs:

```sh
sudo journalctl -u antislop -f
```

### 5. nginx and firewall

Use the same nginx configuration as the Docker path. The upstream remains
`127.0.0.1:4320`. Open 80 and 443 only.

---

## Playwright and rendered reviews

Rendered reviews need Playwright plus Chromium. They are optional.

- The Docker image intentionally does not include Chromium. Keep
  `ANTISLOP_BROWSER_QA=0`, or build a custom image with Playwright and run
  `npx playwright install --with-deps chromium`.
- For the native service, install as the service user:

```sh
sudo -u antislop npm install playwright
sudo -u antislop npx playwright install --with-deps chromium
```

Then set `ANTISLOP_BROWSER_QA=1` and restart.

A 1 GB Always Free instance can run out of memory with Chromium. Use 2 GB or more, or leave
rendered review disabled. DOM and source review still work without it.

If Chromium cannot use its sandbox in a container, set:

```sh
ANTISLOP_CHROMIUM_NO_SANDBOX=1
```

Only do that in a trusted environment. It weakens browser isolation.

---

## Using several projects on one instance

One AntiSlop instance can inspect every project under `ANTISLOP_ALLOWED_ROOTS`.

- Set the root to the parent directory, e.g. `/srv/projects`.
- Each project has its own `.antislop/config.json` and `.antislop/rules.md`.
- Sessions are stored in the browser; the server keeps provider settings and credentials.
- There is no project-to-project bleed in the design system because token files live in the
  projects themselves.

For strict isolation, run one container per project with a separate port and volume:

```yaml
services:
  antislop-clinic:
    image: antislop:local
    ports: ["127.0.0.1:4321:4319"]
    environment:
      ANTISLOP_ALLOWED_ROOTS: /srv/projects/clinic
    volumes:
      - clinic-home:/data/antislop
      - /srv/projects/clinic:/srv/projects/clinic
```

This is not required for normal use. It is useful when different projects have different
owners or trust boundaries.

---

## If you meant Oracle Database or Oracle APEX

AntiSlop does **not** use Oracle Database. Its persistent state is:

- `.antislop/config.json` and `.antislop/rules.md` inside each project,
- `~/.antislop/` (or `ANTISLOP_HOME`) for provider settings and credentials,
- browser `localStorage` for chat history.

It is a Node server, not an APEX application. Running it on an OCI compute instance or in a
container is the intended path.

If you specifically need the design systems stored in Oracle Database, that is a separate
storage adapter and would need to be implemented and tested.

## If you meant Oracle Cloud Infrastructure Registry (OCIR)

You can store the built image in OCIR and pull it on the instance:

```sh
docker build -t antislop:local .
docker tag antislop:local <region>.ocir.io/<namespace>/antislop:0.1.0
docker login <region>.ocir.io
docker push <region>.ocir.io/<namespace>/antislop:0.1.0
```

Then use that image in Compose instead of building locally. Replace the placeholders with
your OCI region, tenancy namespace and auth token. Do not place the auth token in a
committed file.

## Security checklist

- [ ] Keep `4320` bound to `127.0.0.1`; open only 80/443.
- [ ] Put nginx Basic Auth or a VPN in front of the app.
- [ ] Set `ANTISLOP_ALLOWED_ROOTS` to the narrowest useful parent directory.
- [ ] Run as a dedicated OS user or the non-root container user.
- [ ] Keep `.env` and `/etc/antislop.env` at mode `600`.
- [ ] Do not commit provider keys, credentials or screenshots.
- [ ] Back up each project's `.antislop/` directory and the AntiSlop home volume.
- [ ] Disable Playwright on small instances, or size the instance for Chromium.
- [ ] Use TLS. Do not send API keys or project data over plain HTTP.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `curl 127.0.0.1:4320` fails | `docker compose logs -f` or `journalctl -u antislop -n 100` |
| Port already in use | Change `4320` in Compose and the nginx upstream |
| `path_not_allowed` | Add the project parent to `ANTISLOP_ALLOWED_ROOTS` and restart |
| Rendered review unavailable | Install Chromium or set `ANTISLOP_BROWSER_QA=0` |
| Chat stream stalls behind nginx | Keep `proxy_buffering off`, `gzip off`, and the long read timeout |
| Cannot write `.antislop` | Fix ownership/ACL for UID 1000 or the `antislop` service user |
| OCI health check fails | The container listens on 4319 internally; probe `/api/health` on 4320 from the host |
