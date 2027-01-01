import os
import secrets
import shutil
import socket
import subprocess
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from app.config import ROOT, Settings
from app.main import create_app
from app.security import windows


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@pytest.fixture(scope="session")
def server(tmp_path_factory):
    exe = (
        os.environ.get("TEST_MONGOD")
        or shutil.which("mongod")
        or ROOT / ".tools/mongod.exe"
    )
    if not Path(exe).is_file():
        pytest.fail(
            "Install mongod or set TEST_MONGOD to its executable. Tests never use the configured Atlas URI."
        )
    folder = tmp_path_factory.mktemp("isolated-mongo")
    port = free_port()
    uri = f"mongodb://127.0.0.1:{port}/?directConnection=true"
    process = subprocess.Popen(
        [
            str(exe),
            "--dbpath",
            str(folder),
            "--bind_ip",
            "127.0.0.1",
            "--port",
            str(port),
            "--logpath",
            str(folder / "test.log"),
            "--wiredTigerCacheSizeGB",
            "0.25",
        ],
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    try:
        with MongoClient(uri, serverSelectionTimeoutMS=750) as client:
            for _ in range(35):
                if process.poll() is not None:
                    pytest.fail("Isolated mongod did not start")
                try:
                    client.admin.command("ping")
                    break
                except PyMongoError:
                    time.sleep(0.1)
            else:
                pytest.fail("MongoDB startup timed out")
        yield uri
    finally:
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=20)


@pytest.fixture
def cfg(server, tmp_path):
    windows.clear()
    return Settings(
        _env_file=None,
        app_env="test",
        mongodb_uri=server,
        mongodb_database="test_" + secrets.token_hex(6),
        jwt_secret_key=secrets.token_urlsafe(48),
        image_directory=tmp_path,
        emailjs_service_id="",
        emailjs_private_key="",
        smtp_user="",
        smtp_password="",
        admin_email="user9@example.com",
        smtp_host="",
        smtp_from="",
        frontend_url="http://localhost:5173",
    )


@pytest.fixture
def client(cfg):
    with TestClient(create_app(cfg)) as client:
        yield client


@pytest.fixture
def db(client):
    return client.app.state.mongo.connect()
