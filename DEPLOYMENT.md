# Local setup and live deployment

This guide covers local Docker setup and deployment to a Linux VPS with Docker Compose and Caddy. Replace example domains, usernames, paths, and IP addresses with your own values.

## No-cost hosting option: Oracle Cloud Always Free + DuckDNS

The existing Compose stack can run on an Oracle Cloud Infrastructure (OCI) Ubuntu VM, so the application does not need a hosting-specific rewrite. OCI currently offers Always Free Ampere A1 compute in the account's home region, up to a combined 2 OCPUs and 12 GB of memory. Create a small VM such as 1 OCPU and 6 GB RAM, and choose only resources explicitly marked **Always Free eligible**. See [OCI Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm).

1. Create an [OCI Free Tier account](https://www.oracle.com/cloud/free/), choose a home region, and create an Ubuntu 24.04 Ampere A1 VM. Account verification may require an eligible card. Capacity for free shapes can be limited. Keep every resource within the Always Free allowance; OCI's free account can also reclaim idle compute instances when they meet its documented low-utilization thresholds.
2. Assign the VM a public IPv4 address. In the OCI network security rules, allow inbound TCP 22 for SSH (preferably from your own IP), and TCP 80 and 443 for web traffic. Then follow the UFW instructions below on the VM.
3. Create a free subdomain with [DuckDNS](https://www.duckdns.org/), set its IPv4 address to the VM's public IPv4, and wait for DNS to update. If the VM's public IP changes later, update DuckDNS.
4. Continue with the VPS steps below, using the DuckDNS subdomain as `your-domain.example`. Caddy will use it to provide HTTPS. The Docker Compose stack, database volume, and reverse proxy work the same way as on another Ubuntu VPS.

The OCI option is free only while you use Always Free resources and stay within their quotas. It is suitable for a portfolio demo, but Oracle can reclaim eligible idle instances and free capacity may be unavailable. Review OCI's current limits before creating resources. This route still requires account verification and some server setup; it does not provide a managed database or production uptime guarantee.

## Run locally with Docker Desktop

From the repository root in PowerShell:

```powershell
Copy-Item .env.example .env
notepad .env
```

Change the two sample passwords in `.env`, save the file, then start the app:

```powershell
docker compose up --build
```

Open:

- UI: `http://localhost:5173`
- API health: `http://localhost:8080/api/health`
- API list: `http://localhost:8080/api/employees`

The API and UI ports are bound to `127.0.0.1`; they work from this computer and are not published on the machine's public network interfaces. MySQL has no published host port. Compose creates a persistent `employee-data` volume.

Stop the running stack with `Ctrl+C` or `docker compose down`. Both preserve the volume. **Do not run `docker compose down -v` unless you intend to permanently erase all employee records in that volume.**

### Run the API and UI without Compose

This is useful when you want to debug the Spring or React code directly.

1. Start a local MySQL 8 server. Create a database and application account:

   ```sql
   CREATE DATABASE employee_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'employee_app'@'localhost' IDENTIFIED BY 'choose-a-local-password';
   GRANT ALL PRIVILEGES ON employee_db.* TO 'employee_app'@'localhost';
   ```

2. Open a PowerShell terminal and start the API:

   ```powershell
   $env:DB_URL = 'jdbc:mysql://localhost:3306/employee_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
   $env:DB_USERNAME = 'employee_app'
   $env:DB_PASSWORD = 'choose-a-local-password'
   cd EmployeeManagementSystem
   .\mvnw.cmd spring-boot:run
   ```

   Flyway applies the database migrations when the API starts. Use a database backup before pointing the app at an existing employee database.

3. In a second PowerShell terminal, start the UI:

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

4. Open `http://localhost:5173`. Vite proxies `/api` calls to the API on port 8080.

## Deploy to a live VPS

This deployment path assumes an Ubuntu 24.04 VPS, a domain name you control, and SSH access. Hosting and domain costs depend on the provider; this guide does not assume a particular vendor.

### 1. Create the server and point DNS to it

Create an Ubuntu 24.04 server and note its public IPv4 address. In your DNS provider, add an `A` record such as:

```text
Type: A
Name: @       (or the subdomain you want, such as app)
Value: <VPS_PUBLIC_IPV4>
```

If you configure IPv6 on the VPS, add a matching `AAAA` record. Otherwise, remove any stale `AAAA` record for that name. Caddy needs the domain to resolve to the server before it can issue a public certificate.

In the VPS provider's firewall, allow inbound SSH (port 22) from your address and TCP ports 80 and 443 from the internet. Do not open 3306, 5173, or 8080. MySQL stays inside the Compose network; the API and web container ports are bound to loopback.

If you also use UFW on the server, allow SSH, HTTP, and HTTPS before enabling it:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

If SSH uses a nonstandard port, add a UFW rule for that port before enabling UFW so you do not lock yourself out. A domain name is required for the normal browser-trusted certificate in this Caddy setup; an IP-only URL is not a substitute.

### 2. Install Docker Engine and Compose

SSH into the server:

```bash
ssh <DEPLOY_USER>@<VPS_PUBLIC_IPV4>
```

Install Docker Engine from Docker's official Ubuntu apt repository. The following is the current repository-based installation sequence for Ubuntu:

```bash
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker run hello-world
sudo docker compose version
```

Use `sudo docker ...` if your account is not configured for Docker access. Membership in the `docker` group grants root-equivalent control of the server. Docker's published container ports can bypass some host firewall rules, so keep the Compose bindings private and enforce the public allowlist in your VPS firewall as well. See [Docker's Ubuntu install guide](https://docs.docker.com/engine/install/ubuntu/) for prerequisites and updates.

### 3. Put the project on the server

The project folder may be uploaded directly with `scp`. From a local PowerShell terminal at the project root:

```powershell
tar --exclude=".git" --exclude=".env" --exclude="teamspace.tar.gz" --exclude="EmployeeManagementSystem/target" --exclude="frontend/node_modules" --exclude="frontend/dist" --exclude="frontend/.npm-cache" -czf teamspace.tar.gz .
scp .\teamspace.tar.gz <DEPLOY_USER>@<VPS_PUBLIC_IPV4>:/tmp/
```

On the VPS, extract it into `/opt/teamspace`:

```bash
sudo mkdir -p /opt/teamspace
sudo tar -xzf /tmp/teamspace.tar.gz -C /opt/teamspace
sudo chown -R "$USER":"$USER" /opt/teamspace
cd /opt/teamspace
```

Alternatively, initialize a Git repository locally, push it to a Git host, then clone that repository into `/opt/teamspace`. The `.gitignore` excludes `.env`, Java build output, and Node modules.

### 4. Create server-only database credentials

Create a private environment file on the VPS. It is excluded from Git by `.gitignore`:

```bash
cd /opt/teamspace
cp .env.example .env
chmod 600 .env
openssl rand -hex 32
```

Run `openssl rand -hex 32` separately for `DB_PASSWORD` and `DB_ROOT_PASSWORD`. Edit the file:

```bash
nano .env
```

Set `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, and `DB_ROOT_PASSWORD`; replace both sample passwords with the generated values. Do not paste `.env` into Git, a public issue, or a screenshot.

### 5. Build and start the containers

From `/opt/teamspace`:

```bash
sudo docker compose up -d --build
sudo docker compose ps
sudo docker compose logs --tail=100 db api web
```

Wait until `db` and `api` report healthy. Check the API locally on the VPS:

```bash
curl -fsS http://127.0.0.1:8080/api/health
curl -I http://127.0.0.1:5173
```

The database schema is managed by Flyway. If this is an upgrade from the original database, back it up first and resolve duplicate emails before starting; the migration adds a unique email constraint.

### 6. Install Caddy for the domain and HTTPS

Install Caddy as a system service from its official Debian/Ubuntu repository:

```bash
sudo apt install --yes debian-keyring debian-archive-keyring apt-transport-https curl gnupg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg
sudo chmod o+r /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy
```

Install the example config and replace `your-domain.example` with the DNS name you configured:

```bash
sudo cp /opt/teamspace/deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
sudo systemctl status caddy --no-pager
```

The Caddyfile proxies the domain to the React/Nginx container on loopback. Nginx forwards `/api/` to the Spring API inside the Compose network. With public DNS pointing at the VPS and ports 80/443 reachable, Caddy obtains and renews the certificate and redirects HTTP to HTTPS automatically. See [Caddy's install guide](https://caddyserver.com/docs/install) and [automatic HTTPS requirements](https://caddyserver.com/docs/automatic-https).

### 7. Verify the live site

From your computer:

```powershell
curl.exe -I https://your-domain.example
curl.exe https://your-domain.example/api/health
```

Then open `https://your-domain.example`, add a **fictional** employee, edit it, search for it, and delete it. The API is behind the same domain through Nginx; do not add public DNS names or firewall rules for ports 5173, 8080, or 3306.

### 8. Routine updates and backups

For code updates, upload or pull the new source, then rebuild:

```bash
cd /opt/teamspace
sudo docker compose up -d --build
sudo docker compose ps
sudo docker compose logs --tail=100 api web
```

Back up MySQL before schema migrations and on a regular schedule. Example manual dump:

```bash
cd /opt/teamspace
sudo docker compose exec -T db sh -c 'exec mysqldump --single-transaction -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' > employee-backup-$(date +%F).sql
```

Copy backups off the VPS and test restoring them before relying on them. The Docker volume protects data from a normal container restart, but it is not a backup. `docker compose down -v` deletes that volume.

## Public demo security

This project currently has no login or authorization. Anyone who can reach the live app can view, add, edit, and delete records. For a public portfolio demo, keep only fictional data and expect that visitors may change it. Do not put real employee or personal information in this app until authentication and authorization have been added.
