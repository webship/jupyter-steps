# The server of the test site: JupyterLab (and the Notebook pages) over one
# folder of notebooks. Read by `jupyter lab --config <this file>`; the build
# script (.github/scripts/build-ddev-site.sh) sets the variables below.
#
#   JUPYTER_ROOT                the folder of notebooks the server shows
#   JUPYTER_PORT                its port (8888)
#   JUPYTER_IP                  the address it listens on (0.0.0.0 in a container)
#   JUPYTER_TOKEN               the login token (read by the server itself)
#   JUPYTER_PASSWORD_HASH_FILE  a 0600 file with the hash of the login password
#   JUPYTER_WORKSPACES          where the layouts of the app are kept: outside the notebooks
import os

c = get_config()  # noqa: F821 (given by the config loader)

c.ServerApp.ip = os.environ.get('JUPYTER_IP', '0.0.0.0')
c.ServerApp.port = int(os.environ.get('JUPYTER_PORT', '8888'))
c.ServerApp.port_retries = 0
c.ServerApp.open_browser = False
c.ServerApp.root_dir = os.environ['JUPYTER_ROOT']
# Behind the router of the containers: the address the browser uses is not the container's.
c.ServerApp.allow_remote_access = True
c.ServerApp.trust_xheaders = True

# Log in with the password or the token; no form to set a new password.
hash_file = os.environ.get('JUPYTER_PASSWORD_HASH_FILE')
if hash_file and os.path.exists(hash_file):
    with open(hash_file) as f:
        c.PasswordIdentityProvider.hashed_password = f.read().strip()
c.PasswordIdentityProvider.allow_password_change = False

# A deleted file is gone (no trash folder to fill), and an idle kernel nobody
# looks at is shut down after two minutes, so runs never pile kernels up.
c.FileContentsManager.delete_to_trash = False
c.MappingKernelManager.cull_idle_timeout = 120
c.MappingKernelManager.cull_interval = 30

# The layouts the app saves, and the settings a person changes, are kept out of the notebooks folder.
c.LabApp.workspaces_dir = os.environ.get('JUPYTER_WORKSPACES', '/tmp/jupyter-workspaces')
c.LabApp.user_settings_dir = os.environ.get('JUPYTER_USER_SETTINGS', '/tmp/jupyter-user-settings')
# No extension manager: nothing is fetched from a package index.
c.LabApp.extension_manager = 'readonly'
