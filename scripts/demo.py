# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Chạy local hệ thống đặt vé sự kiện thể thao

import argparse
import fcntl
import hashlib
import os
from pathlib import Path
from contextlib import nullcontext
import re
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "src/backend"
FRONTEND = ROOT / "Khoa/src/frontend"
BUILD = ROOT / "build/local"
LOCAL = ROOT / os.environ.get("TICKETING_DATA_DIR", "src/backend/.local")
HOST = "127.0.0.1"
HTTP = build_opener(ProxyHandler({}))


def command(*args, cwd=ROOT):
    subprocess.run(args, cwd=cwd, check=True)


def asio_include():
    if "ASIO_INCLUDE_DIR" in os.environ:
        include = (ROOT / os.environ["ASIO_INCLUDE_DIR"]).resolve()
        if not (include / "asio.hpp").is_file():
            raise RuntimeError(f"Không tìm thấy asio.hpp trong {include}")
        return include

    source = BUILD / "asio"
    include = source / "asio/include"
    if not include.is_dir():
        print("Đang tải Asio 1.30.2…", flush=True)
        with tempfile.TemporaryDirectory(dir=BUILD) as temporary:
            checkout = Path(temporary) / "asio"
            command("git", "clone", "--depth", "1", "--branch", "asio-1-30-2",
                    "https://github.com/chriskohlhoff/asio.git", checkout)
            checkout.rename(source)
    return include


def fetched_libraries():
    """Phiên bản thư viện C++ mà CMakeLists.txt cần, và đã tải đủ hay chưa."""
    tags = " ".join(re.findall(r"GIT_TAG\s+(\S+)", (ROOT / "CMakeLists.txt").read_text()))
    stamp = BUILD / ".fetched-libraries"
    ready = stamp.is_file() and stamp.read_text() == tags and all(
        (BUILD / "_deps" / f"{name}-src/CMakeLists.txt").is_file()
        for name in ("nlohmann_json", "crow")
    )
    return stamp, tags, ready


def prepare(local):
    missing = [tool for tool in ("git", "uv", "node", "npm") if not shutil.which(tool)]
    if missing:
        raise RuntimeError(f"Cài các công cụ còn thiếu: {', '.join(missing)}")

    print("Đang build lõi C++…", flush=True)
    cmake = ["cmake"] if shutil.which("cmake") else ["uv", "tool", "run", "--from", "cmake", "cmake"]
    # Không cho CMake tải lại khi thư viện đã có: đường dẫn CMake do uv cấp có thể đổi giữa các lần chạy.
    stamp, tags, ready = fetched_libraries()
    command(*cmake, "-S", ROOT, "-B", BUILD, "-DTICKETING_BUILD_HTTP=ON",
            f"-DFETCHCONTENT_FULLY_DISCONNECTED={'ON' if ready else 'OFF'}",
            f"-DASIO_INCLUDE_DIR={asio_include()}")
    stamp.write_text(tags)
    command(*cmake, "--build", BUILD, "--target", "ticket_http", "--parallel", "2")

    print("Đang kiểm tra thư viện Python và frontend…", flush=True)
    command("uv", "sync", "--project", BACKEND, "--locked")
    modules = FRONTEND / "node_modules"
    stamp = modules / ".run-dependencies"
    lock_digest = hashlib.sha256((FRONTEND / "package-lock.json").read_bytes()).hexdigest()
    if not (modules / "vite/bin/vite.js").is_file() or (
        not stamp.is_file() or stamp.read_text() != lock_digest
    ):
        command("npm", "ci", cwd=FRONTEND)
        stamp.write_text(lock_digest)

    database = local / "worldcup.sqlite"
    bundle = local / "fifa/bundle.json"
    if not database.exists() and bundle.is_file():
        command(sys.executable, BACKEND / "fifa_statistics.py", bundle, "--db", database)


def preferred_port(name, default):
    value = os.environ.get(name, str(default))
    if not value.isdigit() or not 0 < int(value) < 65536:
        raise RuntimeError(f"{name} phải là số cổng từ 1 đến 65535, đang là {value!r}.")
    return int(value)


def reserve_port(preferred):
    reservation = socket.socket()
    try:
        reservation.bind((HOST, preferred))
    except OSError:
        reservation.bind((HOST, 0))
    return reservation


def start(services, name, reservation, path, args, *, cwd=ROOT, **settings):
    port = reservation.getsockname()[1]
    reservation.close()
    url = f"http://{HOST}:{port}"
    print(f"Đang mở {name} tại {url}…", flush=True)
    environment = {**os.environ, **settings}
    if name != "FastAPI":
        for key in ("GEMINI_API_KEY", "GEMINI_MODEL", "OPENROUTER_API_KEY", "OPENROUTER_MODEL"):
            environment.pop(key, None)
    process = subprocess.Popen(args(port), cwd=cwd, env=environment,
                               start_new_session=True)
    services.append((name, process))
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        check_services(services)
        try:
            with HTTP.open(url + path, timeout=1) as response:
                if response.status == 200:
                    return url
        except (URLError, TimeoutError, ConnectionError):
            time.sleep(0.2)
    raise RuntimeError(f"{name} không phản hồi tại {url + path}")


def check_services(services):
    for name, process in services:
        status = process.poll()
        if status is not None:
            raise RuntimeError(f"{name} đã dừng (mã thoát {status}). Xem log phía trên.")


def stop(services):
    for shutdown_signal in (signal.SIGTERM, signal.SIGKILL):
        for _, process in reversed(services):
            try:
                os.killpg(process.pid, shutdown_signal)
            except ProcessLookupError:
                pass
        if shutdown_signal == signal.SIGTERM:
            deadline = time.monotonic() + 5
            for _, process in services:
                try:
                    process.wait(timeout=max(0, deadline - time.monotonic()))
                except subprocess.TimeoutExpired:
                    break
    for _, process in services:
        process.wait()


def serve(local, *, test_fe=False):
    services = []
    with reserve_port(preferred_port("TICKETING_CROW_PORT", 8080)) as crow, \
            reserve_port(preferred_port("TICKETING_API_PORT", 8000)) as api, \
            reserve_port(preferred_port("TICKETING_WEB_PORT", 5174)) as web:
        try:
            core_url = start(services, "Crow", crow, "/api/sections",
                             lambda _: [BUILD / "ticket_http", FRONTEND / "src/assets/demo-seats.json",
                                        local / "holds.json"],
                             TICKET_HTTP_PORT=str(crow.getsockname()[1]),
                             TICKET_CLOCK_MS="2500" if test_fe else "60000")
            api_url = start(services, "FastAPI", api, "/api/sections",
                            lambda port: ["uv", "run", "--project", BACKEND, "--no-sync", "uvicorn",
                                          "--app-dir", BACKEND, "api:app", "--host", HOST,
                                          "--port", str(port)],
                            CROW_BASE_URL=core_url, WORLDCUP_DB=str(local / "worldcup.sqlite"),
                            **({"GEMINI_API_KEY": "", "GEMINI_MODEL": "",
                                "OPENROUTER_API_KEY": "", "OPENROUTER_MODEL": ""} if test_fe else {}))
            web_url = start(services, "Vite", web, "/api/sections",
                            lambda port: ["npm", "run", "dev", "--", "--host", HOST,
                                          "--port", str(port), "--strictPort",
                                          *(["--bypass-lock"] if test_fe else [])],
                            cwd=FRONTEND, BACKEND_URL=api_url, VITE_TICKET_MODE="live")
            if test_fe:
                command("node", FRONTEND / "node_modules/@playwright/test/cli.js",
                        "install", "chromium", cwd=FRONTEND)
                subprocess.run(
                    ["node", FRONTEND / "node_modules/@playwright/test/cli.js", "test"],
                    cwd=FRONTEND, env={**os.environ, "DSA_TEST_URL": web_url,
                                       "DSA_TEST_OUTPUT": str(BUILD / "playwright")}, check=True,
                )
                return
            print(f"\nMở web: {web_url}\nNhấn Ctrl+C để dừng cả ba tiến trình.", flush=True)
            while True:
                check_services(services)
                time.sleep(0.5)
        finally:
            stop(services)


def interrupt(_signum, _frame):
    raise KeyboardInterrupt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--test-fe", action="store_true")
    args = parser.parse_args()
    signal.signal(signal.SIGTERM, interrupt)
    try:
        if sys.version_info < (3, 11):
            raise RuntimeError("Cần Python 3.11 trở lên.")
        BUILD.mkdir(parents=True, exist_ok=True)
        runtime = tempfile.TemporaryDirectory(prefix="dsa-fe-") if args.test_fe else nullcontext(LOCAL)
        lock_path = BUILD / ("test-fe.lock" if args.test_fe else "run.lock")
        with runtime as directory, lock_path.open("a") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise RuntimeError("Một phiên cùng loại đang chạy.") from None
            local = Path(directory)
            local.mkdir(parents=True, exist_ok=True)
            with (BUILD / "prepare.lock").open("a") as setup_lock:
                fcntl.flock(setup_lock, fcntl.LOCK_EX)
                prepare(local)
            if args.test_fe:
                database = local / "worldcup.sqlite"
                python = BACKEND / ".venv/bin/python"
                command(python, BACKEND / "catalog.py", "--db", database)
                command(python, ROOT / "tests/fixtures/fifa_players.py", "--db", database)
            serve(local, test_fe=args.test_fe)
    except KeyboardInterrupt:
        print("\nĐã dừng.", flush=True)
        return 130
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f"Không chạy được đồ án: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
