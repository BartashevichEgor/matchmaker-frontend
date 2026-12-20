"""Seed real opposite likes and a public mobile fixture manifest for a local demo.

No backend source/schema changes, invented NotificationDto events or direct DB writes.
Only synthetic senders are logged in; existing recipient profiles/passwords are untouched.
Run after prepare-demo.py. Pass --recipient <username> once per demonstration account.
Accepted pairs are retained in the manifest, not reset or replaced on later runs.
"""
import argparse
import importlib.util
import json
import sqlite3
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend", type=Path, required=True)
    parser.add_argument("--state", type=Path, required=True)
    parser.add_argument("--recipient", action="append", required=True)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    assert not args.state.resolve().is_relative_to(repo), "Private credentials must stay outside Git"
    spec = importlib.util.spec_from_file_location("demo", Path(__file__).with_name("prepare-demo.py"))
    demo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo)
    request, api = demo.request, demo.API
    health = request("GET", "http://127.0.0.1:8000/health")
    assert health.get("environment") == "local" and health.get("database") == "sqlite", "Local SQLite backend required"
    accounts = json.loads(args.state.read_text(encoding="utf-8"))["accounts"]
    # Read-only access is used solely to select recipients and avoid existing matches/passes.
    db_path = (args.backend / "core-api/local.db").resolve()
    db = sqlite3.connect(db_path.as_uri() + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    output = repo / "ios/shared/src/commonMain/composeResources/files/incoming-examples.json"
    examples = json.loads(output.read_text(encoding="utf-8")) if output.exists() else []
    tokens = {}

    def token(label):
        if label not in tokens:
            sender = accounts[label]
            assert sender["username"].startswith("video_"), "Only synthetic senders may be used"
            tokens[label] = request("POST", api + "/auth/login", {k: sender[k] for k in ("email", "password")})["access_token"]
        return tokens[label]

    def used(pid, cid, direction):
        return db.execute("SELECT 1 FROM matches WHERE project_id=? AND candidate_id=?", (pid, cid)).fetchone() or db.execute(
            "SELECT 1 FROM swipes WHERE project_id=? AND candidate_id=? AND direction=?", (pid, cid, direction)).fetchone()

    def entry(user, project, candidate_id, title, subtitle, description):
        return dict(recipientId=user["id"], recipientUsername=user["username"], projectId=project["id"],
            candidateId=candidate_id, projectOwnerId=project["owner_id"], projectTitle=project["title"],
            title=title, subtitle=subtitle, description=description)

    prepared = []
    for username in args.recipient:
        user = db.execute("SELECT u.id,u.username,p.visibility FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.username=? AND u.is_verified=1 AND u.is_active=1", (username,)).fetchone()
        assert user, f"Verified recipient not found: {username}"
        owned = db.execute("SELECT * FROM projects WHERE owner_id=? AND visibility='published' AND status='open'", (user["id"],)).fetchone()
        for project_mode in (False, True):
            if project_mode and owned is None or not project_mode and user["visibility"] != "published":
                continue
            existing = [e for e in examples if e["recipientId"] == user["id"] and e["recipientUsername"] == username and (e["candidateId"] != user["id"]) == project_mode]
            original_keys = {(e["projectId"], e["candidateId"]) for e in existing}
            if len(existing) < 3:
                if project_mode:
                    for label in ("creativelab", "databridge", "appforge", "designer", "backend", "android", "showcase"):
                        sender = accounts[label]
                        cid = sender["user_id"]
                        if cid == user["id"] or (owned["id"], cid) in original_keys or used(owned["id"], cid, "project_to_student"):
                            continue
                        profile = db.execute("SELECT * FROM profiles WHERE user_id=? AND visibility='published'", (cid,)).fetchone()
                        if profile:
                            existing.append(entry(user, owned, cid, sender["name"], sender["role"], profile["bio"]))
                        if len(existing) == 3:
                            break
                else:
                    for label in ("creativelab", "databridge", "appforge", "studybuddy", "healthhub", "travelmate", "teamflow", "ecotrack", "showcase"):
                        sender = accounts[label]
                        project = db.execute("SELECT * FROM projects WHERE id=? AND visibility='published' AND status='open'", (sender["project_id"],)).fetchone()
                        if project is None or project["owner_id"] == user["id"] or (project["id"], user["id"]) in original_keys or used(project["id"], user["id"], "student_to_project"):
                            continue
                        existing.append(entry(user, project, user["id"], project["title"], "Команда проекта", project["description"]))
                        if len(existing) == 3:
                            break
                examples.extend(e for e in existing if (e["projectId"], e["candidateId"]) not in original_keys)
            # Idempotently seed the *opposite* side only. Never accept on behalf of the recipient.
            for example in existing:
                sender_id = example["candidateId"] if project_mode else example["projectOwnerId"]
                label = next(k for k, a in accounts.items() if a["user_id"] == sender_id)
                path = f"/projects/{example['projectId']}/my-swipe" if project_mode else f"/projects/{example['projectId']}/candidates/{example['candidateId']}/swipe"
                request("PUT", api + path, {"decision": "like"}, token(label))
            prepared.append(f"{username}: {'project' if project_mode else 'personal'} = {len(existing)}")
    db.close()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(examples, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Prepared real incoming likes (no automatic acceptance): " + "; ".join(prepared))
    print("Public fixture manifest: " + str(output))


if __name__ == "__main__":
    main()
