import os
import json
import time
import redis

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
r = redis.from_url(REDIS_URL, decode_responses=True, socket_timeout=20)

print("[notifier] started, waiting for events...", flush=True)

while True:
    try:
        item = r.blpop("events:loans", timeout=5)
        if item:
            _, raw = item
            event = json.loads(raw)
            tag = event.get("tag", "unknown")
            print(f"[notifier] event={event} tag={tag}", flush=True)
    except Exception as e:
        print(f"[notifier] error: {e}", flush=True)
        time.sleep(1)