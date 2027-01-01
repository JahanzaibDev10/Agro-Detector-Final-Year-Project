"""Run the actual Vite client against a disposable Uvicorn and mongod process."""

import os
import shutil
import subprocess
import threading
import time
import urllib.request

import pytest
import uvicorn

from app.auth import create_user
from app.config import ROOT
from app.main import create_app
from app.schemas import Register

from .conftest import free_port
from .test_api import farmer


def test_browser(cfg):
    api_port, web_port = free_port(), free_port()
    cfg.frontend_url = f"http://localhost:{web_port}"
    app = create_app(cfg)
    db = app.state.mongo.connect()
    account = farmer(9)
    create_user(db, Register(**account), "admin")
    api = uvicorn.Server(
        uvicorn.Config(
            app, host="127.0.0.1", port=api_port, access_log=False, log_level="warning"
        )
    )
    thread = threading.Thread(target=api.run, daemon=True)
    thread.start()
    env = dict(
        os.environ,
        AGRO_BROWSER_TEST="1",
        VITE_API_BASE_URL=f"http://localhost:{api_port}/api",
    )
    vite = subprocess.Popen(
        [
            shutil.which("node"),
            "node_modules/vite/bin/vite.js",
            "--host",
            "localhost",
            "--port",
            str(web_port),
            "--strictPort",
            "--bypass-lock",
        ],
        env=env,
        cwd=ROOT.parent,
    )
    try:
        for _ in range(60):
            try:
                with urllib.request.urlopen(cfg.frontend_url, timeout=1):
                    break
            except OSError:
                time.sleep(0.4)
        else:
            pytest.fail("Vite did not start")
        proc = subprocess.run(
            ["node", "backend/tests/browser.mjs"],
            cwd=ROOT.parent,
            env=dict(
                env, WEB=cfg.frontend_url, TEST_ADMIN_PASSWORD=account["password"]
            ),
            timeout=250,
            check=True,
        )
        assert proc.returncode == 0
        assert db.users.count_documents({}) == 2
        assert db.users.find_one({"role": "farmer"})["farm"]["acres"] == "6"
        assert db.contact_messages.find_one()["delivery"] == "unconfigured"
        assert db.feedback.find_one()["status"] == "Reviewed"
        assert db.contact_messages.find_one()["status"] == "Read"
        assert db.recommendations.count_documents({}) == 1
        assert db.detections.find_one()["status"] == "Manual"
        assert db.notifications.count_documents({"read": True}) == 1
    finally:
        vite.terminate()
        vite.wait(timeout=15)
        api.should_exit = True
        thread.join(timeout=15)
