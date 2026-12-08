#!/usr/bin/env bash
# One-click deploy onto the existing single EC2 box.
# Builds the Vite client here, ships server source and client/dist, reloads the
# one PM2 process, then curls the health URL.
#
#   npm run deploy:aws           deploy only (GitHub Actions uses this)
#   npm run deploy:aws -- setup  after the operator has allowed account login:
#                                check the existing instance, then deploy
#
# Setup does not launch instances, install MongoDB, or write server/.env.
# It never prints secret values, PEM contents, or the health body.
#
# Local env (values are never printed):
#   EC2_HOST            EC2 host (GitHub secret EC2_HOST)
#   EC2_SSH_KEY_PATH    Path to the SSH private key. Keep the PEM outside this repo.
#                       Actions writes GitHub secret EC2_SSH_KEY to this path, then unsets it.
#   PROD_HEALTH_URL     Health URL (GitHub secret PROD_HEALTH_URL)
#   EC2_APP_DIR         Absolute checkout on the box (GitHub secret EC2_APP_DIR)
#   EC2_USER            SSH user (GitHub secret EC2_USER). Default: ubuntu
#   AWS_REGION          Region for setup's security-group check. Falls back to
#                       AWS_DEFAULT_REGION, then the AWS CLI config.
#
# Optional build env, same names as the runbook:
#   VITE_API_URL (default /api), VITE_RAZORPAY_KEY_ID, VITE_ADSENSE_CLIENT
#
# Refuses to ship unless docs/PRODUCTION_RUNBOOK.md still lists these as required
# on the EC2 server/.env, and that file already has them set (names only in output):
#   OTP_MODE=random
#   Twilio: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
#   RAZORPAY_WEBHOOK_SECRET
#
# Setup also requires these names already set on the box (it does not invent them):
#   MONGODB_URI (Atlas mongodb+srv://), JWT_SECRET, NODE_ENV=production,
#   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNBOOK="$ROOT/docs/PRODUCTION_RUNBOOK.md"
REQUIRED_LINE="Required on the EC2 server/.env before deploy:"
MODE="deploy"

die() {
  echo "$1" >&2
  exit 1
}

nginx_server_name_from() {
  local rest="${1#*://}"
  local host="${rest%%/*}"
  host="${host%%:*}"
  if [[ "$host" =~ ^[0-9]+(\.[0-9]+){3}$ ]]; then
    printf '%s' "_"
    return
  fi
  if [[ "$host" == www.* ]]; then
    printf '%s %s' "$host" "${host#www.}"
  else
    printf '%s www.%s' "$host" "$host"
  fi
}

# Prints nothing but key names. Does not create or rewrite the env file.
read_setup_env() {
  local env_file="$1"
  SETUP_NODE_PORT="5000"
  if [[ ! -f "$env_file" ]]; then
    echo "REFUSE: server/.env is missing on the EC2 checkout. Not creating it." >&2
    echo "Missing keys (values not shown): MONGODB_URI JWT_SECRET OTP_MODE TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_PHONE_NUMBER RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET NODE_ENV" >&2
    echo "Put the existing production values in server/.env on the box. Do not paste secrets into chat." >&2
    return 2
  fi

  local seen=" " otp="" node_env="" port="5000" mongo_bad=1 jwt_bad=1
  local line key val lower
  while IFS= read -r line || [[ -n "$line" ]]; do
    case "$line" in
      ''|\#*) continue ;;
    esac
    case "$line" in
      *=*) ;;
      *) continue ;;
    esac
    key="${line%%=*}"
    val="${line#*=}"
    val="${val%$'\r'}"
    val="${val#\"}"
    val="${val%\"}"
    val="${val#\'}"
    val="${val%\'}"
    case "$val" in
      ''|your_*|CHANGE_ME*|...) continue ;;
    esac
    case "$key" in
      OTP_MODE) otp="$(printf '%s' "$val" | tr '[:upper:]' '[:lower:]')" ;;
      NODE_ENV) node_env="$val" ;;
      PORT)
        if [[ "$val" =~ ^[0-9]+$ ]]; then
          port="$val"
        fi
        ;;
      MONGODB_URI)
        lower="$(printf '%s' "$val" | tr '[:upper:]' '[:lower:]')"
        mongo_bad=1
        case "$lower" in
          mongodb+srv://*)
            case "$lower" in
              *localhost*|*127.0.0.1*) ;;
              *)
                case "$val" in
                  *'<'*|*'>'*|*CHANGE_ME*|*change_me*) ;;
                  *) mongo_bad=0; seen="${seen}MONGODB_URI " ;;
                esac
                ;;
            esac
            ;;
        esac
        ;;
      JWT_SECRET)
        jwt_bad=1
        if [[ "$val" != "dev_jwt_secret_change_me" && ${#val} -ge 32 ]]; then
          jwt_bad=0
          seen="${seen}JWT_SECRET "
        fi
        ;;
      TWILIO_ACCOUNT_SID)
        case "$val" in
          AC*) seen="${seen}TWILIO_ACCOUNT_SID " ;;
        esac
        ;;
      *) seen="${seen}${key} " ;;
    esac
  done < "$env_file"

  local missing_keys=()
  [[ "$otp" == "random" ]] || missing_keys+=(OTP_MODE)
  [[ "$node_env" == "production" ]] || missing_keys+=(NODE_ENV)
  [[ "$mongo_bad" -eq 0 ]] || missing_keys+=(MONGODB_URI)
  [[ "$jwt_bad" -eq 0 ]] || missing_keys+=(JWT_SECRET)
  for key in TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_PHONE_NUMBER RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET; do
    case "$seen" in
      *" ${key} "*) ;;
      *) missing_keys+=("$key") ;;
    esac
  done
  if [[ ${#missing_keys[@]} -gt 0 ]]; then
    echo "REFUSE: production server/.env is missing required keys (values not shown): ${missing_keys[*]}" >&2
    echo "Required: NODE_ENV=production, MONGODB_URI as an Atlas mongodb+srv:// string, JWT_SECRET, OTP_MODE=random, Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER), RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET." >&2
    echo "Existing server/.env was not modified." >&2
    return 2
  fi
  SETUP_NODE_PORT="$port"
  echo "OK: production env keys present"
}

if [[ "${1:-}" == "--self-check" ]]; then
  got="$(nginx_server_name_from 'https://studypathshala.com/api/health')"
  [[ "$got" == "studypathshala.com www.studypathshala.com" ]] || die "self-check: server_name"
  got="$(nginx_server_name_from 'https://www.studypathshala.com/api/health')"
  [[ "$got" == "www.studypathshala.com studypathshala.com" ]] || die "self-check: www server_name"
  got="$(nginx_server_name_from 'http://203.0.113.10/api/health')"
  [[ "$got" == "_" ]] || die "self-check: ip server_name"

  check_dir="$(mktemp -d)"
  check_err="$(mktemp)"
  trap 'rm -rf "$check_dir" "$check_err"' EXIT
  jwt_ok="$(printf 'ab%.0s' {1..20})"
  cat > "$check_dir/.env" <<EOF
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://example.mongodb.net/app
JWT_SECRET=${jwt_ok}
OTP_MODE=Random
TWILIO_ACCOUNT_SID=AC00000000000000000000000000000000
TWILIO_AUTH_TOKEN=token-value
TWILIO_PHONE_NUMBER=+10000000000
RAZORPAY_KEY_ID=rzp_test_example
RAZORPAY_KEY_SECRET=secret-value
RAZORPAY_WEBHOOK_SECRET=hook-value
EOF
  cp "$check_dir/.env" "$check_dir/.env.bak"
  read_setup_env "$check_dir/.env" >/dev/null
  [[ "$SETUP_NODE_PORT" == "5000" ]] || die "self-check: node port"
  cmp -s "$check_dir/.env" "$check_dir/.env.bak" || die "self-check: env file was modified"

  printf '%s\n' 'JWT_SECRET=short-secret' 'NODE_ENV=production' > "$check_dir/bad.env"
  if read_setup_env "$check_dir/bad.env" >/dev/null 2>"$check_err"; then
    die "self-check: short JWT was accepted"
  fi
  grep -q 'JWT_SECRET' "$check_err" || die "self-check: JWT_SECRET was not named"
  grep -q 'short-secret' "$check_err" && die "self-check: secret value was printed"

  printf '%s\n' 'MONGODB_URI=mongodb://localhost:27017/app' > "$check_dir/mongo.env"
  if read_setup_env "$check_dir/mongo.env" >/dev/null 2>"$check_err"; then
    die "self-check: local mongo was accepted"
  fi
  grep -q 'MONGODB_URI' "$check_err" || die "self-check: MONGODB_URI was not named"
  grep -q 'localhost' "$check_err" && die "self-check: mongo value was printed"

  if read_setup_env "$check_dir/missing.env" >/dev/null 2>"$check_err"; then
    die "self-check: missing env file was accepted"
  fi
  [[ -e "$check_dir/missing.env" ]] && die "self-check: missing env file was created"
  grep -q 'NODE_ENV' "$check_err" || die "self-check: missing file did not name NODE_ENV"
  echo "self-check ok"
  exit 0
fi

case "${1:-}" in
  ""|deploy) MODE="deploy" ;;
  setup) MODE="setup" ;;
  *) die "Unknown mode: ${1}. Deploy with: npm run deploy:aws    Setup (after login is allowed): npm run deploy:aws -- setup" ;;
esac

if [[ "$MODE" == "setup" && -n "${GITHUB_ACTIONS:-}" ]]; then
  die "Setup did not run. GitHub Actions stays deploy-only (npm run deploy:aws)."
fi

missing=()
[[ -z "${EC2_HOST:-}" ]] && missing+=(EC2_HOST)
[[ -z "${EC2_SSH_KEY_PATH:-}" ]] && missing+=(EC2_SSH_KEY_PATH)
[[ -z "${PROD_HEALTH_URL:-}" ]] && missing+=(PROD_HEALTH_URL)
[[ -z "${EC2_APP_DIR:-}" ]] && missing+=(EC2_APP_DIR)
if [[ ${#missing[@]} -gt 0 ]]; then
  echo "Deploy did not run. Missing: ${missing[*]}" >&2
  echo "Set EC2_HOST (EC2 host), EC2_SSH_KEY_PATH (SSH key path), PROD_HEALTH_URL (health URL), and EC2_APP_DIR (checkout on the box)." >&2
  echo "EC2_USER defaults to ubuntu. GitHub secret names: EC2_HOST, EC2_USER, EC2_SSH_KEY, EC2_APP_DIR, PROD_HEALTH_URL, VITE_API_URL, VITE_RAZORPAY_KEY_ID." >&2
  exit 1
fi

EC2_USER="${EC2_USER:-ubuntu}"

[[ -f "$EC2_SSH_KEY_PATH" ]] || die "Deploy did not run. EC2_SSH_KEY_PATH is not a file. Point it at a PEM outside this repo."
if ! grep -q "PRIVATE KEY" "$EC2_SSH_KEY_PATH"; then
  die "Deploy did not run. EC2_SSH_KEY_PATH does not contain a private key. Keep the PEM outside this repo."
fi

root_real="$(cd "$ROOT" && pwd -P)"
key_dir="$(cd "$(dirname "$EC2_SSH_KEY_PATH")" && pwd -P)"
key_real="$key_dir/$(basename "$EC2_SSH_KEY_PATH")"
case "$key_real" in
  "$root_real"|"$root_real"/*)
    die "Deploy did not run. SSH key path is inside the repo. Keep the PEM outside this checkout."
    ;;
esac

[[ -f "$RUNBOOK" ]] || die "Refusing deploy: docs/PRODUCTION_RUNBOOK.md is missing, so required production env is not documented."
requirement="$(grep -F "$REQUIRED_LINE" "$RUNBOOK" || true)"
[[ -n "$requirement" ]] || die "Refusing deploy: production env requirements are not documented in docs/PRODUCTION_RUNBOOK.md."
for key in OTP_MODE TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_PHONE_NUMBER RAZORPAY_WEBHOOK_SECRET; do
  if ! printf '%s\n' "$requirement" | grep -q "$key"; then
    die "Refusing deploy: ${key} is not listed as required production env on the server."
  fi
done
printf '%s\n' "$requirement" | grep -q "Twilio" || die "Refusing deploy: Twilio is not listed as required production env on the server."

SSH=(ssh -i "$EC2_SSH_KEY_PATH" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=20)
RSYNC_RSH="ssh -i $(printf '%q' "$EC2_SSH_KEY_PATH") -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=20"
remote_app="$(printf '%q' "$EC2_APP_DIR")"

# Adjust ingress on the instance's existing security groups.
# Never authorizes 27017, 5000, or 5001. Never launches an instance.
setup_security_group() {
  command -v aws >/dev/null 2>&1 || die "Setup stopped. AWS CLI is not installed. Use the AWS CLI already on this machine. Do not paste access keys into chat."
  if ! aws sts get-caller-identity >/dev/null 2>&1; then
    die "Setup stopped. No AWS CLI session on this machine. Log in locally (existing profile or aws login). Do not paste access keys into chat."
  fi

  local region="${AWS_REGION:-${AWS_DEFAULT_REGION:-}}"
  if [[ -z "$region" ]]; then
    region="$(aws configure get region 2>/dev/null || true)"
  fi
  [[ -n "$region" ]] || die "Setup stopped. AWS region is unset. Set AWS_REGION or AWS_DEFAULT_REGION. No region was guessed."

  local host_ip="$EC2_HOST"
  if [[ ! "$host_ip" =~ ^[0-9]+(\.[0-9]+){3}$ ]]; then
    host_ip="$(getent ahostsv4 "$EC2_HOST" 2>/dev/null | awk '{print $1; exit}')"
  fi
  [[ -n "${host_ip:-}" ]] || die "Setup stopped. Could not resolve EC2_HOST to an IPv4 address."

  local admin_ip
  admin_ip="$(curl -fsS --max-time 10 https://checkip.amazonaws.com | tr -d '[:space:]')"
  [[ "$admin_ip" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || die "Setup stopped. Could not detect the current admin IPv4 address. SSH was not opened to the world."

  local AWS=(aws --region "$region")
  local instance_ids
  instance_ids="$("${AWS[@]}" ec2 describe-instances \
    --filters "Name=ip-address,Values=${host_ip}" "Name=instance-state-name,Values=pending,running,stopping,stopped" \
    --query 'Reservations[].Instances[].InstanceId' \
    --output text)" || die "Setup stopped. Could not describe EC2 instances."
  local -a ids=()
  local id
  for id in $instance_ids; do
    [[ -z "$id" || "$id" == "None" ]] && continue
    ids+=("$id")
  done
  if [[ ${#ids[@]} -eq 0 ]]; then
    die "Setup stopped. No EC2 instance in ${region} has public IP matching EC2_HOST. Not launching an instance."
  fi
  if [[ ${#ids[@]} -gt 1 ]]; then
    die "Setup stopped. More than one instance matches EC2_HOST. Not choosing one."
  fi
  id="${ids[0]}"

  local state
  state="$("${AWS[@]}" ec2 describe-instances --instance-ids "$id" \
    --query 'Reservations[0].Instances[0].State.Name' --output text)" || die "Setup stopped. Could not read instance state."
  [[ "$state" == "running" ]] || die "Setup stopped. Instance ${id} is ${state}. Not starting instances."

  local sgs
  sgs="$("${AWS[@]}" ec2 describe-instances --instance-ids "$id" \
    --query 'Reservations[].Instances[].SecurityGroups[].GroupId' --output text)" || die "Setup stopped. Could not read security groups."
  local -a groups=()
  local sg
  for sg in $sgs; do
    [[ -z "$sg" || "$sg" == "None" ]] && continue
    groups+=("$sg")
  done
  [[ ${#groups[@]} -gt 0 ]] || die "Setup stopped. Instance ${id} has no security group. Not creating one."

  sg_invoke() {
    local action="$1" group="$2" port="$3" cidr="$4"
    local err
    if err="$("${AWS[@]}" ec2 "$action" --group-id "$group" --protocol tcp --port "$port" --cidr "$cidr" 2>&1)"; then
      return 0
    fi
    if [[ "$action" == "authorize-security-group-ingress" ]] && grep -q 'InvalidPermission.Duplicate' <<<"$err"; then
      return 0
    fi
    if [[ "$action" == "revoke-security-group-ingress" ]] && grep -q 'InvalidPermission.NotFound' <<<"$err"; then
      return 0
    fi
    echo "Setup stopped. Could not update security group ${group} for tcp/${port}." >&2
    exit 1
  }

  sg_revoke_world_v6() {
    local group="$1" port="$2" err
    if err="$("${AWS[@]}" ec2 revoke-security-group-ingress --group-id "$group" \
      --ip-permissions "IpProtocol=tcp,FromPort=${port},ToPort=${port},Ipv6Ranges=[{CidrIpv6=::/0}]" 2>&1)"; then
      echo "Security group ${group}: removed public IPv6 tcp/${port}"
      return 0
    fi
    if grep -Eq 'InvalidPermission.NotFound|InvalidParameter|InvalidGroup' <<<"$err"; then
      return 0
    fi
    echo "Setup stopped. Could not review public IPv6 tcp/${port} on ${group}." >&2
    exit 1
  }

  echo "Checking security group on the existing instance"
  for sg in "${groups[@]}"; do
    sg_invoke authorize-security-group-ingress "$sg" 80 "0.0.0.0/0"
    sg_invoke authorize-security-group-ingress "$sg" 443 "0.0.0.0/0"
    sg_invoke authorize-security-group-ingress "$sg" 22 "${admin_ip}/32"
    sg_invoke revoke-security-group-ingress "$sg" 22 "0.0.0.0/0"
    sg_revoke_world_v6 "$sg" 22
    # Nginx is the front door. MongoDB is Atlas, not a port on this box.
    for closed in 5000 5001 27017; do
      sg_invoke revoke-security-group-ingress "$sg" "$closed" "0.0.0.0/0"
      sg_revoke_world_v6 "$sg" "$closed"
    done
    echo "Security group ${sg}: tcp/80 and tcp/443 open; SSH limited to the current admin address; public 5000, 5001, and 27017 not left open to the world"
  done
}

setup_host() {
  local server_name remote_name
  server_name="$(nginx_server_name_from "$PROD_HEALTH_URL")"
  remote_name="$(printf '%q' "$server_name")"
  echo "Checking host packages, app directory, env key names, Nginx, and PM2"
  {
    declare -f read_setup_env
    cat <<'REMOTE'
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
me="$(whoami)"

sudo_ok() {
  if ! sudo -n true 2>/dev/null; then
    echo "REFUSE: passwordless sudo is required for the EC2 user. Do not paste a password into chat." >&2
    exit 2
  fi
}
sudo_ok

node_major=0
if command -v node >/dev/null 2>&1; then
  node_major="$(node -p 'Number(process.versions.node.split(".")[0])' 2>/dev/null || echo 0)"
fi
pkgs=()
for p in nginx build-essential libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev librsvg2-dev; do
  dpkg -s "$p" >/dev/null 2>&1 || pkgs+=("$p")
done
if [[ "$node_major" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -n -E bash -
  sudo -n apt-get install -y nodejs
fi
if [[ ${#pkgs[@]} -gt 0 ]]; then
  sudo -n apt-get update
  sudo -n apt-get install -y "${pkgs[@]}"
fi
if ! command -v pm2 >/dev/null 2>&1; then
  sudo -n npm install -g pm2
fi
sudo -n systemctl enable nginx
sudo -n systemctl start nginx
echo "OK: Node, PM2, Nginx, and node-canvas libraries"

sudo -n mkdir -p "$APP_DIR/server"
sudo -n chown -R "${me}:${me}" "$APP_DIR"
if [[ -e "$APP_DIR/server/uploads" && ! -d "$APP_DIR/server/uploads" ]]; then
  echo "REFUSE: server/uploads exists and is not a directory. Not deleting it." >&2
  exit 2
fi
mkdir -p "$APP_DIR/server/uploads"
echo "OK: app directory and server/uploads"

# Read only. Never create or rewrite server/.env.
read_setup_env "$APP_DIR/server/.env"
port="$SETUP_NODE_PORT"

site=/etc/nginx/sites-available/studywithpathshala
if [[ -f "$site" ]]; then
  if ! grep -q "127.0.0.1:${port}" "$site" || ! grep -q "client/dist" "$site" || ! grep -q "/api" "$site"; then
    echo "REFUSE: Nginx site studywithpathshala exists but does not serve client/dist and proxy /api to 127.0.0.1:${port}. Not overwriting it." >&2
    exit 2
  fi
  echo "OK: Nginx site present"
else
  sudo -n tee "$site" >/dev/null <<NGINX
server {
    listen 80;
    server_name ${SERVER_NAME};

    root ${APP_DIR}/client/dist;
    index index.html;
    client_max_body_size 50M;

    location ^~ /api/ {
        proxy_pass http://127.0.0.1:${port}/api/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location ^~ /uploads/ {
        proxy_pass http://127.0.0.1:${port}/uploads/;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location ~* \.(?:js|mjs|css|png|jpg|jpeg|gif|ico|svg|webp|woff2?|ttf|eot|map)$ {
        try_files \$uri =404;
        expires 7d;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
NGINX
  sudo -n ln -sfn "$site" /etc/nginx/sites-enabled/studywithpathshala
  # shortcut: the stock default site is removed only when this file is first created, so it does not take port 80.
  if [[ -e /etc/nginx/sites-enabled/default ]]; then
    sudo -n rm -f /etc/nginx/sites-enabled/default
  fi
  echo "OK: Nginx site created"
fi
sudo -n nginx -t
sudo -n systemctl reload nginx

if [[ -f "$APP_DIR/server/ecosystem.config.js" ]]; then
  cd "$APP_DIR/server"
  if pm2 describe studywithpathshala-api >/dev/null 2>&1; then
    state="$(pm2 jlist | node -e '
      let d = "";
      process.stdin.on("data", (c) => { d += c; });
      process.stdin.on("end", () => {
        let apps;
        try { apps = JSON.parse(d); } catch (e) { process.exit(1); }
        apps = apps.filter((a) => a.name === "studywithpathshala-api");
        const fork = apps.length === 1 && apps.every((a) => String((a.pm2_env && a.pm2_env.exec_mode) || "").indexOf("fork") !== -1);
        process.stdout.write(fork ? "ok" : "reset");
      });
    ' || true)"
    if [[ "$state" == "ok" ]]; then
      pm2 restart studywithpathshala-api --update-env >/dev/null
    elif [[ "$state" == "reset" ]]; then
      pm2 delete studywithpathshala-api >/dev/null
      pm2 start ecosystem.config.js >/dev/null
    else
      echo "REFUSE: could not read PM2 process shape for studywithpathshala-api." >&2
      exit 2
    fi
  else
    pm2 start ecosystem.config.js >/dev/null
  fi
  pm2 save >/dev/null
  sudo -n env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$me" --hp "$HOME" >/dev/null 2>&1 || echo "WARN: pm2 startup was not installed. Reboot will not start the API until that is run on the box."
  echo "OK: PM2 studywithpathshala-api fork instances 1"
else
  echo "OK: PM2 app will start during deploy (server code is not on the box yet)"
fi
REMOTE
  } | "${SSH[@]}" "$EC2_USER@$EC2_HOST" "APP_DIR=${remote_app} SERVER_NAME=${remote_name} bash -s"
}

if [[ "$MODE" == "setup" ]]; then
  setup_security_group
  setup_host
fi

echo "Checking production env key names on the server"
"${SSH[@]}" "$EC2_USER@$EC2_HOST" "APP_DIR=${remote_app} bash -s" <<'REMOTE'
set -euo pipefail
env_file="${APP_DIR}/server/.env"
if [[ ! -f "$env_file" ]]; then
  echo "REFUSE: server/.env is missing on the EC2 checkout." >&2
  echo "Required: OTP_MODE=random, Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER), RAZORPAY_WEBHOOK_SECRET." >&2
  exit 2
fi
otp=""
declare -a need_keys
need_keys=(TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_PHONE_NUMBER RAZORPAY_WEBHOOK_SECRET)
# shellcheck disable=SC2034
declare -A present
while IFS= read -r line || [[ -n "$line" ]]; do
  case "$line" in
    ''|\#*) continue ;;
  esac
  case "$line" in
    *=*) ;;
    *) continue ;;
  esac
  key="${line%%=*}"
  val="${line#*=}"
  val="${val%$'\r'}"
  val="${val#\"}"
  val="${val%\"}"
  val="${val#\'}"
  val="${val%\'}"
  case "$val" in
    ''|your_*|CHANGE_ME*|...) continue ;;
  esac
  if [[ "$key" == "OTP_MODE" ]]; then
    otp="$(printf '%s' "$val" | tr '[:upper:]' '[:lower:]')"
  else
    present["$key"]=1
  fi
done < "$env_file"
missing_keys=()
if [[ "$otp" != "random" ]]; then
  missing_keys+=(OTP_MODE)
fi
for key in "${need_keys[@]}"; do
  if [[ -z "${present[$key]:-}" ]]; then
    missing_keys+=("$key")
  fi
done
if [[ ${#missing_keys[@]} -gt 0 ]]; then
  echo "REFUSE: production server/.env is missing required keys (values not shown): ${missing_keys[*]}" >&2
  echo "Required: OTP_MODE=random, Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER), RAZORPAY_WEBHOOK_SECRET." >&2
  exit 2
fi
echo "OK: production env keys present"
REMOTE

echo "Building client"
(
  cd "$ROOT/client"
  npm ci
  export VITE_API_URL="${VITE_API_URL:-/api}"
  export VITE_RAZORPAY_KEY_ID="${VITE_RAZORPAY_KEY_ID:-}"
  export VITE_ADSENSE_CLIENT="${VITE_ADSENSE_CLIENT:-}"
  if [[ -z "$VITE_RAZORPAY_KEY_ID" ]]; then
    echo "WARN: VITE_RAZORPAY_KEY_ID is unset. This build will not include a Razorpay key." >&2
  fi
  npm run build
)
[[ -f "$ROOT/client/dist/index.html" ]] || die "Client build did not produce client/dist/index.html."

echo "Shipping server (uploads, logs, node_modules, and server/.env stay on the box)"
rsync -az \
  --exclude '.env' \
  --exclude '.env.local' \
  --exclude 'uploads/' \
  --exclude 'logs/' \
  --exclude 'node_modules/' \
  --exclude 'coverage/' \
  --exclude '*.pem' \
  --exclude '*.key' \
  -e "$RSYNC_RSH" \
  "$ROOT/server/" \
  "$EC2_USER@$EC2_HOST:$EC2_APP_DIR/server/"

echo "Shipping client/dist"
rsync -az --delete \
  -e "$RSYNC_RSH" \
  "$ROOT/client/dist/" \
  "$EC2_USER@$EC2_HOST:$EC2_APP_DIR/client/dist/"

echo "Installing server dependencies and reloading PM2"
"${SSH[@]}" "$EC2_USER@$EC2_HOST" "APP_DIR=${remote_app} bash -s" <<'REMOTE'
set -euo pipefail
cd "$APP_DIR/server"
mkdir -p uploads
npm ci --omit=dev
node -e "require('canvas')"
if pm2 describe studywithpathshala-api >/dev/null 2>&1; then
  pm2 restart studywithpathshala-api --update-env
else
  pm2 start ecosystem.config.js
fi
pm2 save
REMOTE

echo "Checking health"
ok=0
code="000"
for _ in 1 2 3 4 5 6; do
  code="$(curl -sS -o /tmp/deploy-aws-health.json -w '%{http_code}' --max-time 20 "$PROD_HEALTH_URL" || true)"
  if [[ "$code" == "200" ]] && grep -q '"success":true' /tmp/deploy-aws-health.json; then
    ok=1
    break
  fi
  sleep 5
done
rm -f /tmp/deploy-aws-health.json
if [[ "$ok" != "1" ]]; then
  echo "Health check failed: HTTP ${code}" >&2
  exit 1
fi
echo "API OK"
