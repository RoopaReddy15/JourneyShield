"""Run from project root: py -m backend.server"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
import json
from .api import handle

FRONTEND=Path(__file__).resolve().parents[1]/"frontend"

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(FRONTEND),**kwargs)
    def json_response(self,status,data):
        raw=json.dumps(data,ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Content-Length",str(len(raw)))
        self.send_header("Cache-Control","no-store")
        self.end_headers()
        self.wfile.write(raw)
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=="/health" or path.startswith("/api/"):
            self.json_response(*handle("GET",path))
        else:
            super().do_GET()
    def do_POST(self):
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0<size<=16384:
                self.json_response(400,{"error":"Invalid request size"});return
            body=json.loads(self.rfile.read(size))
        except (ValueError,UnicodeError):
            self.json_response(400,{"error":"Invalid JSON"});return
        self.json_response(*handle("POST",urlsplit(self.path).path,body))

if __name__=="__main__":
    server=ThreadingHTTPServer(("127.0.0.1",8000),Handler)
    print("JourneyShield: http://127.0.0.1:8000",flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
