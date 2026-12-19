"""Lambda HTTP API v2 handler; also serves the frontend from one origin."""
import json
import base64
from pathlib import Path
from .api import handle

FRONTEND=Path(__file__).resolve().parents[1]/"frontend"
STATIC={"/":"index.html","/index.html":"index.html","/assistance.html":"assistance.html",
        "/style.css":"style.css","/app.js":"app.js","/assistance.js":"assistance.js","/config.js":"config.js",
        "/shared.js":"shared.js","/favicon.svg":"favicon.svg"}
MIME={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
      ".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml"}
def response(status,body,content_type="application/json; charset=utf-8"):
    return {"statusCode":status,"headers":{"Content-Type":content_type,"Cache-Control":"no-store"},"body":body}
def lambda_handler(event,context):
    method=event.get("requestContext",{}).get("http",{}).get("method","GET")
    path=event.get("rawPath","/")
    if method=="GET" and path in STATIC:
        file=FRONTEND/STATIC[path]
        return response(200,file.read_text(encoding="utf-8"),MIME[file.suffix])
    body=None
    if method=="POST":
        try:
            raw=event.get("body") or ""
            if len(raw)>24000: raise ValueError()
            if event.get("isBase64Encoded"): raw=base64.b64decode(raw)
            if len(raw)>16384: raise ValueError()
            body=json.loads(raw)
        except (ValueError,TypeError):
            return response(400,json.dumps({"error":"Invalid JSON or request size"}))
    status,data=handle(method,path,body)
    return response(status,json.dumps(data,ensure_ascii=False))
