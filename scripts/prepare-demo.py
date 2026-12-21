"""Prepare repeatable local video accounts through the public API, without resetting data.

Passwords are random and stored only in --state (outside Git). Requires local outbox mode.
Run: python scripts/prepare-demo.py --backend ../matchmaker-backend --state <private-json>
"""
import argparse
import json
import re
import secrets
import struct
import time
import urllib.error
import urllib.request
import zlib
from pathlib import Path

API = "http://127.0.0.1:8000/api/v1"
CHAT = "http://127.0.0.1:3000/chat"


def request(method, url, data=None, token=None, raw=None, content_type="application/json"):
    headers = {"Content-Type": content_type}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = raw if raw is not None else json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            value = response.read()
            return json.loads(value) if "json" in response.headers.get("Content-Type", "") else value
    except urllib.error.HTTPError as error:
        # Never include bearer tokens or passwords in diagnostics.
        raise RuntimeError(f"{method} {url}: HTTP {error.code}: {error.read().decode()[:250]}") from None


def png_avatar():
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
    rows = b"".join(b"\0" + bytes((139, 107, 96)) * 64 for _ in range(64))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B", 64, 64, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend", type=Path, required=True)
    parser.add_argument("--state", type=Path, required=True)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    if args.state.resolve().is_relative_to(repo):
        parser.error("Store credentials outside the Git checkout")
    health = request("GET", "http://127.0.0.1:8000/health")
    assert health.get("environment") == "local" and health["dependencies"]["mail"] == "outbox", "Local outbox mode is required"
    assert request("GET", "http://127.0.0.1:3000/health")["dependencies"]["database"]
    outbox = args.backend / "core-api/.local/outbox"
    definitions = [
        ("showcase", "Мария", "Волкова", "developer", "UI/UX", ["Figma", "SQL"], "remote"),
        ("teamflow", "Анна", "Соколова", "project", "UI/UX", ["Figma"], "remote"),
        ("ecotrack", "Никита", "Морозов", "project", "Backend", ["Python", "SQL"], "hybrid"),
        ("studybuddy", "Ольга", "Миронова", "project", "Frontend", ["TypeScript"], "onsite"),
        ("healthhub", "Иван", "Лебедев", "project", "Android-разработчик", ["Kotlin", "Compose"], "remote"),
        ("travelmate", "Софья", "Петрова", "project", "UI/UX", ["Figma", "SQL"], "hybrid"),
        ("designer", "Елена", "Смирнова", "developer", "UI/UX", ["Figma"], "remote"),
        ("backend", "Алексей", "Ковалёв", "developer", "Backend", ["Python", "SQL"], "hybrid"),
        ("android", "Даниил", "Орлов", "developer", "Android-разработчик", ["Kotlin", "Compose"], "remote"),
        ("creativelab", "Анастасия", "Белова", "developer", "UI/UX", ["Figma"], "remote"),
        ("databridge", "Михаил", "Соколов", "developer", "Backend", ["Python", "SQL"], "hybrid"),
        ("appforge", "Виктория", "Морозова", "developer", "Android-разработчик", ["Kotlin", "Compose"], "remote"),
    ]
    state = json.loads(args.state.read_text(encoding="utf-8")) if args.state.exists() else {"accounts": {}, "version": 1}
    accounts = state["accounts"]

    def save():
        args.state.parent.mkdir(parents=True, exist_ok=True)
        args.state.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")

    sessions = {}
    for label, first, last, mode, role, skills, fmt in definitions:
        if label not in accounts:
            username = f"video_{label}_{secrets.token_hex(3)}"
            accounts[label] = dict(username=username, email=f"{username}@example.com", password="Video1!" + secrets.token_urlsafe(15), mode=mode)
            save()
        user = accounts[label]
        if not user.get("registered"):
            request("POST", API + "/auth/register", {k: user[k] for k in ("username", "email", "password", "mode")})
            user["registered"] = True
            save()
        if not user.get("verified"):
            code = None
            for attempt in range(20):
                for mail in sorted(outbox.glob("*.txt"), key=lambda p: p.stat().st_mtime, reverse=True):
                    text = mail.read_text(encoding="utf-8")
                    if text.startswith(f"To: {user['email']}\n"):
                        code = re.search(r"(?:Код подтверждения|Code):\s*(\d{6})", text).group(1)
                        break
                if code:
                    break
                time.sleep(.25)
            assert code, f"No local verification message for {label}"
            request("POST", API + "/auth/verify-email", dict(email=user["email"], code=code))
            user["verified"] = True
            save()
        sessions[label] = request("POST", API + "/auth/login", {k: user[k] for k in ("email", "password")})

    roles = request("GET", API + "/roles?limit=100")
    skills_catalog = request("GET", API + "/skills?limit=100")
    def catalog_id(catalog, path, name, token):
        existing = next((item for item in catalog if item["name"].casefold() == name.casefold()), None)
        if existing is None:
            existing = request("POST", API + path, {"name": name}, token)
            catalog.append(existing)
        return existing["id"]

    for label, first, last, mode, role, skills, fmt in definitions:
        token = sessions[label]["access_token"]
        role_id = catalog_id(roles, "/roles", role, token)
        skill_ids = [catalog_id(skills_catalog, "/skills", name, token) for name in skills]
        complete = mode == "developer"
        profile = request("PATCH", API + "/profiles/me", dict(first_name=first, last_name=last,
            bio=f"{role}. Участвую в учебных и продуктовых проектах, открыта к сотрудничеству." if complete else "",
            experience="Учебные и личные проекты", role_id=role_id if complete else None,
            skills=[dict(skill_id=i, level=3) for i in skill_ids] if complete else [],
            work_format=fmt, visibility="published" if complete else "draft"), token)
        accounts[label].update(user_id=profile["user_id"], name=f"{first} {last}", role=role)
        if complete and not profile["has_photo"]:
            boundary = "matchmaker-video-avatar"
            body = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="avatar.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + png_avatar() + f"\r\n--{boundary}--\r\n".encode())
            request("PUT", API + "/profiles/me/avatar", token=token, raw=body, content_type=f"multipart/form-data; boundary={boundary}")
            assert request("GET", API + "/profiles/me/avatar", token=token)
        if mode == "project" or label in ("showcase", "creativelab", "databridge", "appforge"):
            title = {"teamflow": "TeamFlow", "ecotrack": "EcoTrack", "studybuddy": "StudyBuddy", "showcase": "DesignLab", "healthhub": "HealthHub", "travelmate": "TravelMate", "creativelab": "CreativeLab", "databridge": "DataBridge", "appforge": "AppForge"}[label]
            payload = dict(title=title, description=f"{title}: команда создаёт полезный учебный сервис. Ищем участника для совместной работы над приложением.",
                role_ids=[role_id], skills=[dict(skill_id=i, weight=3) for i in skill_ids], work_format=fmt, commitment="part_time", visibility="draft")
            owned = request("GET", API + "/projects?mine=true", token=token)
            project = request("PUT" if owned else "POST", API + "/projects" + (f"/{owned[0]['id']}" if owned else ""), payload, token)
            assert project["visibility"] == "draft"
            payload["visibility"] = "published"
            project = request("PUT", API + f"/projects/{project['id']}", payload, token)
            request("PATCH", API + f"/projects/{project['id']}/status", {"status": "open"}, token)
            accounts[label]["project_id"] = project["id"]
        assert request("GET", API + "/onboarding", token=token)["next_setup"] == "none"
        save()

    for owner_label, candidate_label in [("teamflow", "showcase"), ("ecotrack", "showcase"), ("showcase", "designer"), ("showcase", "backend")]:
        owner, candidate = accounts[owner_label], accounts[candidate_label]
        ot, ct = sessions[owner_label]["access_token"], sessions[candidate_label]["access_token"]
        pid = owner["project_id"]
        request("PUT", API + f"/projects/{pid}/my-swipe", {"decision": "like"}, ct)
        match = request("PUT", API + f"/projects/{pid}/candidates/{candidate['user_id']}/swipe", {"decision": "like"}, ot)["match"]
        assert match
        conversations = request("GET", CHAT + "/conversations", token=ct)
        conversation = next(c for c in conversations if c["match_id"] == match["id"])
        for side, token, body in [("candidate", ct, "Здравствуйте! Интересен ваш проект. Расскажете подробнее о задачах?"), ("owner", ot, "Привет! Рады знакомству. Давайте обсудим задачи и удобное время встречи.")]:
            payload = dict(client_message_id=f"video-seed-{owner_label}-{candidate_label}-{side}", body=body)
            first = request("POST", CHAT + f"/conversations/{conversation['id']}/messages", payload, token)["message"]
            again = request("POST", CHAT + f"/conversations/{conversation['id']}/messages", payload, token)["message"]
            assert first["id"] == again["id"], "Retry duplicated a message"
    # One real pre-like: the video user can reciprocate from the project catalog.
    request("PUT", API + f"/projects/{accounts['studybuddy']['project_id']}/candidates/{accounts['showcase']['user_id']}/swipe", {"decision": "like"}, sessions["studybuddy"]["access_token"])
    request("PUT", API + f"/favorites/project/{accounts['studybuddy']['project_id']}", token=sessions["showcase"]["access_token"])
    request("PUT", API + f"/favorites/profile/{accounts['android']['user_id']}", token=sessions["showcase"]["access_token"])
    save()
    print(f"PASS: {len(definitions)} verified local accounts, 9 published projects, 4 mutual matches, real two-way chats, avatars and favorites. Existing accounts preserved.")
    print(f"Private account sheet: {args.state.resolve()}")


if __name__ == "__main__":
    main()
