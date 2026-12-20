"""Exercise a real incoming demo like -> mutual match -> persistent two-way chat.

Consumes one invitation of a synthetic recipient, never one of a real user.
Run with --state <private accounts.json> [--recipient-label teamflow].
"""
import argparse
import importlib.util
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state", required=True, type=Path)
    parser.add_argument("--recipient-label", default="teamflow")
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location("demo", Path(__file__).with_name("prepare-demo.py"))
    demo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo)
    request, api, chat = demo.request, demo.API, demo.CHAT
    assert request("GET", "http://127.0.0.1:8000/health").get("environment") == "local"
    accounts = json.loads(args.state.read_text(encoding="utf-8"))["accounts"]
    recipient = accounts[args.recipient_label]
    assert recipient["username"].startswith("video_"), "Only a synthetic recipient may be tested"
    token = request("POST", api + "/auth/login", {k: recipient[k] for k in ("email", "password")})["access_token"]
    fixtures = json.loads((Path(__file__).resolve().parents[1] / "ios/shared/src/commonMain/composeResources/files/incoming-examples.json").read_text(encoding="utf-8"))
    example = next(e for e in fixtures if e["recipientId"] == recipient["user_id"] and e["recipientUsername"] == recipient["username"])
    pid, cid = example["projectId"], example["candidateId"]
    personal = cid == recipient["user_id"]
    path = f"/projects/{pid}/my-swipe" if personal else f"/projects/{pid}/candidates/{cid}/swipe"
    match = request("PUT", api + path, {"decision": "like"}, token)["match"]
    assert match and (match["project_id"], match["candidate_id"]) == (pid, cid)
    # A retry returns the same server match rather than producing a duplicate.
    assert request("PUT", api + path, {"decision": "like"}, token)["match"]["id"] == match["id"]
    matches = request("GET", api + "/matches?limit=100", token=token)
    assert sum(m["id"] == match["id"] for m in matches) == 1
    notifications = request("GET", api + "/notifications?limit=100", token=token)
    assert any(n["payload"].get("match_id") == match["id"] for n in notifications)
    conversation = next(c for c in request("GET", chat + "/conversations", token=token) if c["match_id"] == match["id"])
    other_id = example["projectOwnerId"] if personal else cid
    other = next(a for a in accounts.values() if a["user_id"] == other_id)
    assert other["username"].startswith("video_")
    other_token = request("POST", api + "/auth/login", {k: other[k] for k in ("email", "password")})["access_token"]
    for who, session, body in [("recipient", token, "Спасибо за отклик! Давайте обсудим проект."), ("sender", other_token, "Здравствуйте! Буду рад обсудить задачи команды.")]:
        payload = dict(client_message_id=f"incoming-check-{match['id']}-{who}", body=body)
        message = request("POST", chat + f"/conversations/{conversation['id']}/messages", payload, session)["message"]
        assert message["body"] == body
        assert request("POST", chat + f"/conversations/{conversation['id']}/messages", payload, session)["message"]["id"] == message["id"]
    # Both sides can reload the same authorized conversation after sending.
    for session in (token, other_token):
        assert any(c["id"] == conversation["id"] for c in request("GET", chat + "/conversations", token=session))
        page = request("GET", chat + f"/conversations/{conversation['id']}/messages", token=session)
        messages = page["messages"]
        assert len({m["sender_user_id"] for m in messages}) >= 2
    print(f"PASS: real incoming invitation -> unique mutual match #{match['id']} -> authorized two-way chat; retries and reload preserved. Only synthetic accounts used.")


if __name__ == "__main__":
    main()
