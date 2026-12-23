from fastapi import FastAPI

app = FastAPI(title="Reports Service")

@app.post("/report")
def create_report(payload: dict):
    print(f"[reports] received: {payload}", flush=True)
    return {"status": "ok"}