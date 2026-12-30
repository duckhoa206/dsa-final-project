# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 30/12/2026
# Nội dung: Chạy local hệ thống đặt vé sự kiện thể thao trên Linux, macOS và Windows

import argparse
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
from urllib.request import ProxyHandler, build_opener, urlopen
import zipfile

WINDOWS = os.name == "nt"
if WINDOWS:
    import msvcrt
else:
    import fcntl
    import termios


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "src/backend"
FRONTEND = ROOT / "Khoa/src/frontend"
PRESENTATION = ROOT / "presentation"
MOBILE = ROOT / "Khoa/src/mobile"
BUILD = ROOT / "build/local"
SERVER = BUILD / ("ticket_http.exe" if WINDOWS else "ticket_http")
ZIG = "ziglang==0.17.1"
SETUP_STAMP = BUILD / ".setup"
LOCAL = ROOT / os.environ.get("TICKETING_DATA_DIR", "src/backend/.local")
HOST = "127.0.0.1"
NO_LAN = ("Không tìm được địa chỉ IP LAN. Kiểm tra Wi-Fi hoặc mạng dây, "
          "hoặc đặt REACT_NATIVE_PACKAGER_HOSTNAME=<IP của máy> trước lệnh.")
HTTP = build_opener(ProxyHandler({}))


def command(*args, cwd=ROOT):
    subprocess.run(args, cwd=cwd, check=True)


def acquire(lock, *, wait):
    """Giữ khóa tệp tới khi đóng tệp. Khi wait là False, báo BlockingIOError nếu nơi khác đang giữ."""
    if not WINDOWS:
        fcntl.flock(lock, fcntl.LOCK_EX | (0 if wait else fcntl.LOCK_NB))
        return
    while True:
        try:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            return
        except OSError:
            if not wait:
                raise BlockingIOError from None
            time.sleep(0.5)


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
    tags = " ".join(re.findall(r"GIT_TAG\s+(\S+)", (ROOT / "CMakeLists.txt").read_text("utf-8")))
    stamp = BUILD / ".fetched-libraries"
    ready = stamp.is_file() and stamp.read_text() == tags and all(
        (BUILD / "_deps" / f"{name}-src/CMakeLists.txt").is_file()
        for name in ("nlohmann_json", "crow")
    )
    return stamp, tags, ready


def build_with_cmake():
    cmake = ["cmake"] if shutil.which("cmake") else ["uv", "tool", "run", "--from", "cmake", "cmake"]
    # Không cho CMake tải lại khi thư viện đã có: đường dẫn CMake do uv cấp có thể đổi giữa các lần chạy.
    stamp, tags, ready = fetched_libraries()
    command(*cmake, "-S", ROOT, "-B", BUILD, "-DTICKETING_BUILD_HTTP=ON",
            f"-DFETCHCONTENT_FULLY_DISCONNECTED={'ON' if ready else 'OFF'}",
            f"-DASIO_INCLUDE_DIR={asio_include()}")
    stamp.write_text(tags)
    command(*cmake, "--build", BUILD, "--target", "ticket_http", "--parallel", "2")


def download_headers(repository, tag):
    """Tải mã nguồn một thư viện chỉ gồm tệp tiêu đề từ GitHub, không cần Git."""
    target = BUILD / "headers" / f"{repository.split('/')[1]}-{tag}"
    if not target.is_dir():
        print(f"Đang tải {repository} {tag}…", flush=True)
        target.parent.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=BUILD) as temporary:
            archive = Path(temporary) / "source.zip"
            with urlopen(f"https://codeload.github.com/{repository}/zip/refs/tags/{tag}", timeout=60) as response, \
                    archive.open("wb") as output:
                shutil.copyfileobj(response, output)
            with zipfile.ZipFile(archive) as files:
                # Chỉ lấy thư mục include. Đường dẫn test của các thư viện dài quá giới hạn Windows.
                files.extractall(temporary, [name for name in files.namelist() if "/include/" in name])
            next(path for path in Path(temporary).iterdir() if path.is_dir()).rename(target)
    return target


def build_with_zig():
    """Biên dịch bằng Zig do uv tải về, dùng cho máy chưa có trình biên dịch C++."""
    cmake = (ROOT / "CMakeLists.txt").read_text("utf-8")

    def listed(command_name):
        block = re.search(rf"{command_name}\(ticket_core(?: PUBLIC)?\s+(.*?)\n\)", cmake, re.DOTALL)
        return [line.strip().strip('"') for line in block[1].splitlines()]

    def tag(repository):
        return re.search(rf"{repository}\.git\s+GIT_TAG\s+(\S+)", cmake)[1]

    headers = [
        download_headers("nlohmann/json", tag("nlohmann/json")) / "include",
        download_headers("CrowCpp/Crow", tag("CrowCpp/Crow")) / "include",
        download_headers("chriskohlhoff/asio", "asio-1-30-2") / "asio/include",
    ]
    # Đường dẫn tương đối để thư mục chứa dự án có dấu vẫn chạy trên Windows.
    command("uv", "run", "--no-project", "--with", ZIG, "python", "-m", "ziglang", "c++", "-std=c++17", "-O2",
            "-DASIO_STANDALONE", "-DASIO_NO_DEPRECATED",
            *(f"-I{path}" for path in listed("target_include_directories")),
            *(f"-I{path.relative_to(ROOT).as_posix()}" for path in headers),
            "src/backend/ticket_http.cpp", *listed("add_library"),
            *(["-lws2_32", "-lmswsock"] if WINDOWS else ["-pthread"]),
            "-o", SERVER.relative_to(ROOT).as_posix())


def install_npm(directory, entrypoint):
    lockfile = directory / "package-lock.json"
    if not lockfile.is_file():
        raise RuntimeError(f"Thiếu {lockfile.relative_to(ROOT)}. Kiểm tra bản mã vừa tải.")

    modules = directory / "node_modules"
    stamp = modules / ".run-dependencies"
    lock_digest = hashlib.sha256(lockfile.read_bytes()).hexdigest()
    if not (modules / entrypoint).is_file() or (
        not stamp.is_file() or stamp.read_text() != lock_digest
    ):
        print(f"Đang cài gói npm cho {directory.relative_to(ROOT)}…", flush=True)
        command(shutil.which("npm"), "ci", cwd=directory)
        stamp.write_text(lock_digest)


def setup_digest():
    """Dấu của mã C++ và các tệp khóa thư viện, để biết khi nào cần chạy lại npm run setup."""
    files = [ROOT / "CMakeLists.txt", BACKEND / "uv.lock",
             FRONTEND / "package-lock.json", PRESENTATION / "package-lock.json"]
    for folder in (BACKEND, *(ROOT / name / "src/backend" for name in ("Huy", "Khoa", "Thiện", "Quân"))):
        files += sorted(path for path in folder.rglob("*.[ch]pp") if ".venv" not in path.parts)
    digest = hashlib.sha256()
    for path in files:
        digest.update(path.read_bytes())
    return digest.hexdigest()


def check_setup(*, app):
    """Chỉ xem đã cài đủ chưa, không tải và không biên dịch."""
    needed = [SERVER, BACKEND / ".venv", FRONTEND / "node_modules/vite/bin/vite.js",
              PRESENTATION / "node_modules/vite/bin/vite.js"]
    if app:
        needed.append(MOBILE / "node_modules/expo/bin/cli")
    if not all(path.exists() for path in needed):
        raise RuntimeError("Máy này chưa cài thư viện. Chạy npm run setup một lần rồi chạy lại lệnh này.")
    if not SETUP_STAMP.is_file() or SETUP_STAMP.read_text() != setup_digest():
        print("Mã C++ hoặc danh sách thư viện đã đổi từ lần cài trước. "
              "Chạy npm run setup để cập nhật.", flush=True)


def import_statistics(local):
    database = local / "worldcup.sqlite"
    bundle = local / "fifa/bundle.json"
    if not database.exists() and bundle.is_file():
        command(sys.executable, BACKEND / "fifa_statistics.py", bundle, "--db", database)


def prepare(*, slide, app):
    missing = [tool for tool in ("uv", "node", "npm") if not shutil.which(tool)]
    if missing:
        raise RuntimeError(f"Cài các công cụ còn thiếu: {', '.join(missing)}")

    print("Đang build lõi C++…", flush=True)
    compiler = os.environ.get("CXX", "c++").split()
    if not WINDOWS and compiler and all(shutil.which(tool) for tool in (compiler[0], "make", "git")):
        build_with_cmake()
    else:
        build_with_zig()

    print("Đang kiểm tra thư viện Python…", flush=True)
    command("uv", "sync", "--project", BACKEND, "--locked")
    install_npm(FRONTEND, "vite/bin/vite.js")
    if slide:
        install_npm(PRESENTATION, "vite/bin/vite.js")
    if app:
        install_npm(MOBILE, "expo/bin/cli")


def preferred_port(name, default):
    value = os.environ.get(name, str(default))
    if not value.isdigit() or not 0 < int(value) < 65536:
        raise RuntimeError(f"{name} phải là số cổng từ 1 đến 65535, đang là {value!r}.")
    return int(value)


def reserve_port(preferred, host=HOST):
    reservation = socket.socket()
    if not WINDOWS:
        # Dùng lại cổng vừa đóng. Trên Windows cờ này cho phép chiếm cả cổng đang bận.
        reservation.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        reservation.bind((host, preferred))
        reservation.listen()
    except OSError:
        reservation.close()
        reservation = socket.socket()
        reservation.bind((host, 0))
        reservation.listen()
    return reservation


def start(services, name, reservation, path, args, *, cwd=ROOT, **settings):
    port = reservation.getsockname()[1]
    reservation.close()
    url = f"http://{HOST}:{port}"
    print(f"Đang mở {name}…", flush=True)
    environment = {**os.environ, **settings}
    if name != "FastAPI":
        for key in ("GEMINI_API_KEY", "GEMINI_MODEL", "OPENROUTER_API_KEY", "OPENROUTER_MODEL"):
            environment.pop(key, None)
    process = subprocess.Popen(args(port), cwd=cwd, env=environment, stdin=subprocess.DEVNULL,
                               **({"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if WINDOWS
                                  else {"start_new_session": True}))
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
    if WINDOWS:
        for _, process in reversed(services):
            if process.poll() is None:
                subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], check=False,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            process.wait()
        return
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


def get_lan_ip():
    # Máy có VPN hoặc nhiều card mạng có thể tự chỉ định địa chỉ mà iPhone thấy được.
    if chosen := os.environ.get("REACT_NATIVE_PACKAGER_HOSTNAME"):
        return chosen
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            # Chọn đường ra theo bảng định tuyến. UDP connect không gửi gói tin.
            probe.connect(("1.1.1.1", 80))
            address = probe.getsockname()[0]
    except OSError as error:
        raise RuntimeError(NO_LAN) from error
    if address == "0.0.0.0" or address.startswith("127."):
        raise RuntimeError(NO_LAN)
    return address


def run_app(services, reservation, api_url, lan_ip):
    port = reservation.getsockname()[1]
    print(
        "\nCài Expo Go trên iPhone và kết nối cùng Wi-Fi với máy tính.\n"
        "Đăng nhập cùng một tài khoản Expo trên iPhone và trên máy tính "
        "(chạy npx expo login trong Khoa/src/mobile).",
        flush=True,
    )
    if shutil.which("systemctl") and subprocess.run(
        ["systemctl", "is-active", "--quiet", "ufw"], check=False,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    ).returncode == 0:
        subnet = lan_ip.rsplit(".", 1)[0] + ".0/24"
        print(
            "Nếu iPhone bị tường lửa chặn, tự chạy lệnh sau.\n"
            f"sudo ufw allow from {subnet} to any port {port} proto tcp",
            flush=True,
        )

    print(f"Đang mở Expo tại {lan_ip}:{port}. Quét mã QR bên dưới bằng iPhone.", flush=True)
    terminal = termios.tcgetattr(sys.stdin) if not WINDOWS and sys.stdin.isatty() else None
    reservation.close()
    # Expo đọc phím trực tiếp từ terminal và nhận tín hiệu cùng nhóm tiến trình.
    process = subprocess.Popen(
        ["node", "node_modules/expo/bin/cli", "start", "--lan", "--port", str(port)],
        cwd=MOBILE,
        env={**os.environ, "BACKEND_URL": api_url, "REACT_NATIVE_PACKAGER_HOSTNAME": lan_ip},
    )
    try:
        while (status := process.poll()) is None:
            check_services(services)
            time.sleep(0.2)
        if status in (130, -signal.SIGINT):
            raise KeyboardInterrupt
        if status != 0:
            raise RuntimeError(f"Expo đã dừng (mã thoát {status}). Xem log phía trên.")
    finally:
        try:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
        finally:
            if terminal is not None:
                termios.tcsetattr(sys.stdin, termios.TCSANOW, terminal)


def within_root(path):
    """Đường dẫn tương đối nếu được, vì chương trình C++ trên Windows không đọc được mọi chữ có dấu."""
    return path.relative_to(ROOT) if path.is_relative_to(ROOT) else path


def show_addresses(web, slide, api, core, expo=None):
    rows = [("Web", web, "đặt vé, mở trang này trước"), ("Slide", slide, "bài thuyết trình"),
            ("API", api + "/docs", "FastAPI, thử từng route"), ("Lõi C++", core + "/api/sections", "Crow")]
    if expo:
        rows.append(("App", expo, "iPhone, quét mã QR bên dưới"))
    width = max(len(url) for _, url, _ in rows)
    print(f"\n  ➜  Local:  {web}\n")
    for name, url, note in rows:
        print(f"     {name:<8} {url:<{width}}   {note}")
    print("\n  Giữ Ctrl rồi bấm vào địa chỉ để mở. Nhấn Ctrl+C để dừng tất cả.\n", flush=True)


def serve(local, *, test_fe=False, app=False):
    lan_ip = get_lan_ip() if app else None
    services = []
    with reserve_port(preferred_port("TICKETING_CROW_PORT", 8080)) as crow, \
            reserve_port(preferred_port("TICKETING_API_PORT", 8000)) as api, \
            reserve_port(preferred_port("TICKETING_WEB_PORT", 5174)) as web, \
            (nullcontext() if test_fe else reserve_port(preferred_port("TICKETING_SLIDE_PORT", 5180))) as slide, \
            (reserve_port(preferred_port("TICKETING_APP_PORT", 8081), "0.0.0.0") if app else nullcontext()) as expo:
        try:
            core_url = start(services, "Crow", crow, "/api/sections",
                             lambda _: [SERVER, within_root(FRONTEND / "src/assets/demo-seats.json"),
                                        within_root(local / "holds.json")],
                             TICKET_HTTP_PORT=str(crow.getsockname()[1]),
                             TICKET_CLOCK_MS="2500" if test_fe else "60000")
            api_url = start(services, "FastAPI", api, "/api/sections",
                            lambda port: ["uv", "run", "--project", BACKEND, "--no-sync", "uvicorn",
                                          "--app-dir", BACKEND, "api:app", "--host", HOST,
                                          "--port", str(port), "--log-level", "warning"],
                            CROW_BASE_URL=core_url, WORLDCUP_DB=str(local / "worldcup.sqlite"),
                            **({"GEMINI_API_KEY": "", "GEMINI_MODEL": "",
                                "OPENROUTER_API_KEY": "", "OPENROUTER_MODEL": ""} if test_fe else {}))
            web_url = start(services, "Web", web, "/api/sections",
                            lambda port: ["node", "node_modules/vite/bin/vite.js", "--host", HOST,
                                          "--port", str(port), "--strictPort", "--logLevel", "warn",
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
            slide_url = start(services, "Slide", slide, "/",
                              lambda port: ["node", "node_modules/vite/bin/vite.js", "--host", HOST,
                                            "--port", str(port), "--strictPort", "--logLevel", "warn"],
                              cwd=PRESENTATION)
            show_addresses(web_url, slide_url, api_url, core_url,
                           f"http://{lan_ip}:{expo.getsockname()[1]}" if app else None)
            if app:
                run_app(services, expo, api_url, lan_ip)
                return
            while True:
                check_services(services)
                time.sleep(0.5)
        finally:
            stop(services)


def interrupt(_signum, _frame):
    raise KeyboardInterrupt


def main():
    parser = argparse.ArgumentParser(description="Chuẩn bị và chạy hệ thống đặt vé.")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--setup", action="store_true", help="Cài gói và biên dịch lõi C++.")
    modes.add_argument("--app", action="store_true", help="Chạy web, slide và Expo.")
    modes.add_argument("--test-fe", action="store_true", help="Kiểm thử web bằng Playwright.")
    args = parser.parse_args()
    signal.signal(signal.SIGTERM, interrupt)
    if not WINDOWS:
        # Đóng cửa sổ terminal cũng phải dừng các dịch vụ, nếu không chúng giữ cổng mãi.
        signal.signal(signal.SIGHUP, interrupt)
    # Windows mặc định dùng bảng mã cũ, in và đọc tiếng Việt sẽ lỗi.
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    os.environ.setdefault("PYTHONUTF8", "1")
    try:
        if sys.version_info < (3, 11):
            raise RuntimeError("Cần Python 3.11 trở lên.")
        mobile_ready = (MOBILE / "package-lock.json").is_file()
        if args.app and not mobile_ready:
            raise RuntimeError("Thiếu Khoa/src/mobile/package-lock.json. Kiểm tra bản mã vừa tải.")
        BUILD.mkdir(parents=True, exist_ok=True)
        runtime = tempfile.TemporaryDirectory(prefix="dsa-fe-") if args.test_fe else nullcontext(LOCAL)
        lock_path = BUILD / ("test-fe.lock" if args.test_fe else "run.lock")
        with runtime as directory, lock_path.open("a") as lock:
            try:
                acquire(lock, wait=False)
            except BlockingIOError:
                raise RuntimeError("Một phiên cùng loại đang chạy.") from None
            local = Path(directory)
            local.mkdir(parents=True, exist_ok=True)
            if args.setup or args.test_fe:
                with (BUILD / "prepare.lock").open("a") as setup_lock:
                    acquire(setup_lock, wait=True)
                    digest = setup_digest()
                    prepare(slide=args.setup, app=args.setup and mobile_ready)
                    if args.setup:
                        SETUP_STAMP.write_text(digest)
            else:
                check_setup(app=args.app)
            import_statistics(local)
            if args.setup:
                print("Đã cài xong. Từ giờ chỉ cần chạy npm run demo để mở web và slide.", flush=True)
                if mobile_ready:
                    print("Để chạy thêm Expo cho iPhone, dùng npm run app.", flush=True)
                return 0
            if args.test_fe:
                database = local / "worldcup.sqlite"
                python = BACKEND / (".venv/Scripts/python.exe" if WINDOWS else ".venv/bin/python")
                command(python, BACKEND / "catalog.py", "--db", database)
                command(python, ROOT / "tests/fixtures/fifa_players.py", "--db", database)
            serve(local, test_fe=args.test_fe, app=args.app)
    except KeyboardInterrupt:
        print("\nĐã dừng.", flush=True)
        return 130
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f"Không chạy được đồ án: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
