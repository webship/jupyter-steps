#!/usr/bin/env bash
# Builds the site the suite runs against: JupyterLab (with the Notebook pages)
# on a pinned release, over the notebooks of this pack (site/notebooks: a small
# tea shop with made-up data). Login with a password or a token.
#
# By default in a DDEV project of type generic (no database container): the
# app brings its own language into its container. uv (a single binary, put in
# the project folder) fetches a standalone Python and makes a virtual
# environment in the project, so no image is built and nothing is installed in
# the web image. The server runs as a daemon of the web container on port 8888;
# the router sends https://<PROJECT_NAME>.ddev.site to it. SERVE=host does the
# same with this machine's Python (uv if it is on PATH, else python3 -m venv)
# on http://127.0.0.1:<PORT>, with no container at all.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME       the DDEV project name                               (default jupytersteps)
#   SITE_DIR           the project folder                                  (default a new temporary folder)
#   JUPYTERLAB_VERSION the release of JupyterLab                            (default 4.7.0)
#   NOTEBOOK_VERSION   the release of the Notebook pages                    (default 7.7.0)
#   PYTHON_VERSION     the Python uv fetches in the container               (default 3.12)
#   JUPYTER_PASSWORD   the login password                                   (default the Workspace's shared test password)
#   JUPYTER_TOKEN      the login token                                      (default webship-test-token)
#   SERVE              ddev, or host: Python on this machine                (default ddev)
#   PORT               the port on this machine when SERVE=host             (default 8880)
#   MEMORY_LIMIT       the memory cap of the web container                  (default 1g)
#   START_LOCK         a lock file held (flock) while the project starts, on a machine where other
#                      builds start projects too                          (default none)
#   COUNTS_ONLY        1: build nothing; print what the site holds (each file of the notebooks folder and its
#                      checksum), to compare runs
#
# The password and the token are test values of a local site. They go into
# 0600 files of the project (.jupyter/), never on a command line: the server
# reads the hash of the password and the token from there. No account at any
# vendor, no extension fetched from a package index, no news fetched.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-jupytersteps}"
JUPYTERLAB_VERSION="${JUPYTERLAB_VERSION:-4.7.0}"
NOTEBOOK_VERSION="${NOTEBOOK_VERSION:-7.7.0}"
PYTHON_VERSION="${PYTHON_VERSION:-3.12}"
SERVE="${SERVE:-ddev}"
PORT="${PORT:-8880}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"

case "$SERVE" in ddev|host) ;; *) echo "SERVE is ddev or host, not $SERVE." >&2; exit 1 ;; esac
if [ "$SERVE" = host ]; then
  SITE_URL="http://127.0.0.1:${PORT}"
  HEALTH_URL="$SITE_URL/api"
else
  SITE_URL="https://${PROJECT_NAME}.ddev.site"
  HEALTH_URL="http://127.0.0.1:8888/api"
fi

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command where the app runs: in the web container (stdin closed: an open
# stdin pipe keeps some tools waiting), or here.
run() {
  if [ "$SERVE" = host ]; then
    (cd "$SITE_DIR" && bash -c "$1") </dev/null
  else
    ddev exec "cd /var/www/html && $1" </dev/null
  fi
}

# Wait until the server answers (its version, which needs no login).
wait_for_app() {
  local attempt
  for attempt in $(seq 1 150); do
    if run "curl -fsS -o /dev/null $HEALTH_URL" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "The server did not answer at $HEALTH_URL." >&2
  if [ "$SERVE" = host ]; then tail -40 "$SITE_DIR/app.log" >&2 || true; else ddev logs -s web --tail 40 </dev/null >&2 || true; fi
  return 1
}

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  # What a run could change: the files of the notebooks folder (names, checksums). Checkpoints are left out: the app
  # writes them when it opens a notebook.
  run "cd notebooks && find . -name .ipynb_checkpoints -prune -o -type f -print | sort | xargs sha1sum"
  exit 0
fi

# The notebooks and the server's configuration, with JupyterLab and the Notebook pages pinned to one release each.
rm -rf notebooks
mkdir -p notebooks .jupyter
cp -R "$REPO_DIR/site/notebooks/." notebooks/
cp "$REPO_DIR/site/config/jupyter_server_config.py" "$REPO_DIR/site/config/overrides.json" .jupyter/
printf 'jupyterlab==%s\nnotebook==%s\n' "$JUPYTERLAB_VERSION" "$NOTEBOOK_VERSION" > requirements.txt
# The token and the password, in 0600 files (the hash of the password is made once the server's Python is there).
(
  umask 077
  printf '%s' "${JUPYTER_TOKEN:-webship-test-token}" > .jupyter/token
  printf '%s' "${JUPYTER_PASSWORD:-dD.123123ddd}" > .jupyter/password
)

# The daemon: the server, with its token read from the 0600 file, its settings overrides in place, and the
# configuration of the project only (never a person's own ~/.jupyter).
cat > .jupyter/serve.sh <<'SERVE_EOF'
#!/usr/bin/env bash
# Runs the notebook server of the project. It waits for the build rather than fail.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$here" && [ -x .venv/bin/jupyter-lab ] && [ -s .jupyter/password.hash ] || { sleep 5; exit 1; }
JUPYTER_TOKEN="$(cat .jupyter/token)"
export JUPYTER_TOKEN
export JUPYTER_ROOT="$here/notebooks" JUPYTER_PASSWORD_HASH_FILE="$here/.jupyter/password.hash"
export JUPYTER_CONFIG_DIR="$here/.jupyter/config" JUPYTER_RUNTIME_DIR="$here/.jupyter/runtime"
export JUPYTER_WORKSPACES="${JUPYTER_WORKSPACES:-/tmp/jupyter-workspaces-$(basename "$here")}"
export JUPYTER_USER_SETTINGS="${JUPYTER_USER_SETTINGS:-/tmp/jupyter-user-settings-$(basename "$here")}"
exec .venv/bin/jupyter-lab --config "$here/.jupyter/jupyter_server_config.py"
SERVE_EOF
chmod +x .jupyter/serve.sh

# The server's Python packages, then the settings overrides (autosave off, a closed notebook shuts its kernel
# down, no news) and the hash of the password.
install_app() {
  run "mkdir -p .venv/share/jupyter/lab/settings && cp .jupyter/overrides.json .venv/share/jupyter/lab/settings/overrides.json"
  run "umask 077 && .venv/bin/python -c 'from jupyter_server.auth import passwd; import sys; print(passwd(open(\".jupyter/password\").read()))' > .jupyter/password.hash && rm -f .jupyter/password"
}

if [ "$SERVE" = ddev ]; then
  # A project of this name somewhere else is somebody else's: never touch it.
  if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
    EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
    if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
      echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
      exit 1
    fi
  fi
  # A generic project with no database container: the router sends ports 80
  # and 443 of the project's address to the server on port 8888.
  ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
    --nodejs-version=24 --omit-containers=db </dev/null
  cat > .ddev/config.jupyter.yaml <<'CONFIG_EOF'
# The notebook server of this project. The web container serves no files of
# its own: the router sends ports 80 and 443 of the project's address to the
# server on port 8888 (WebSockets included), which the web container runs as a
# daemon with the project's own Python (.venv, made by uv).
web_extra_exposed_ports:
  - name: jupyter
    container_port: 8888
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: jupyter
    command: "bash /var/www/html/.jupyter/serve.sh"
    directory: /var/www/html
web_environment:
  - UV_PYTHON_INSTALL_DIR=/var/www/html/.python
  - UV_CACHE_DIR=/var/www/html/.uv/cache
CONFIG_EOF
  # A memory cap, so a build on a shared machine never takes more than its share.
  cat > .ddev/docker-compose.memory.yaml <<MEMORY_EOF
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
MEMORY_EOF
  if [ -n "${START_LOCK:-}" ]; then
    flock -x "$START_LOCK" ddev start -y </dev/null
  else
    ddev start -y </dev/null
  fi
  # uv in the project folder, then a standalone Python and the server's packages in .venv.
  run "mkdir -p .uv && { [ -x .uv/uv ] || curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR=/var/www/html/.uv UV_NO_MODIFY_PATH=1 sh >/dev/null; }"
  run "UV_HTTP_TIMEOUT=300 .uv/uv venv --quiet --allow-existing --python $PYTHON_VERSION .venv && UV_HTTP_TIMEOUT=300 .uv/uv pip install --quiet --python .venv/bin/python -r requirements.txt"
  install_app
  ddev exec "supervisorctl restart webextradaemons:jupyter >/dev/null 2>&1; true" </dev/null
else
  if command -v uv >/dev/null 2>&1; then
    uv venv --quiet --allow-existing --python "$PYTHON_VERSION" .venv </dev/null
    UV_HTTP_TIMEOUT=300 uv pip install --quiet --python .venv/bin/python -r requirements.txt </dev/null
  else
    python3 -m venv .venv
    .venv/bin/pip install --quiet -r requirements.txt </dev/null
  fi
  install_app
  # Python on this machine: the server runs on after this script, its process id in app.pid.
  if [ -f app.pid ] && kill -0 "$(cat app.pid)" 2>/dev/null; then kill "$(cat app.pid)"; sleep 2; fi
  JUPYTER_IP=127.0.0.1 JUPYTER_PORT="$PORT" nohup bash .jupyter/serve.sh > app.log 2>&1 </dev/null &
  echo $! > app.pid
fi
wait_for_app

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the notebook site on JupyterLab ${JUPYTERLAB_VERSION} and Notebook ${NOTEBOOK_VERSION} at $SITE_URL"
