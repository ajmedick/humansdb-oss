"""Local humansDB preview. Run python3 preview.py alongside the static editor."""
import collections, concurrent.futures, datetime, json, re, subprocess, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

cache={}
def get(url):
    if url in cache and cache[url][0]>time.time():
        return cache[url][1]
    raw=subprocess.check_output(['curl','-q','-fsS','--max-time','9',url],stderr=subprocess.DEVNULL).decode()
    if len(cache)>300: cache.clear()
    cache[url]=(time.time()+1800,raw)
    return raw

def api(path):
    return json.loads(get('https://api.github.com/'+path))

def calendar(owner):
    html=get('https://github.com/users/'+owner+'/contributions')
    counts=dict(re.findall(r'for="(contribution-day-component-[^"]+)".*?>(No|[0-9,]+) contribution',html))
    today=datetime.date.today()
    return sorted((d,int(level),int(counts[i].replace('No','0').replace(',','')))
        for d,i,level in re.findall(r'data-date="([^"]+)" id="([^"]+)" data-level="(.)"',html)
        if i in counts and 0<=(today-datetime.date.fromisoformat(d)).days<365)

def repos(name):
    if '/' in name:
        items=[api('repos/'+name)]
    else:
        items=[r for r in api('users/'+name+'/repos?sort=pushed&per_page=100') if not r['fork']]
    if not items:return {}
    featured=max(items,key=lambda r:r['stargazers_count'])
    selected=[r for r in items if r.get('language')][:10]
    def languages(r):
        try:return api('repos/'+r['full_name']+'/languages')
        except Exception:return {}
    totals=collections.Counter()
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        for result in pool.map(languages,selected):totals.update(result)
    return dict(repo=featured['full_name'],description=featured['description'],stars=featured['stargazers_count'],languages=dict(totals.most_common()))

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        origin=self.headers.get('Origin','')
        if origin and origin not in ('http://127.0.0.1:8873','http://localhost:8873'):
            return self.send_error(403)
        match=re.fullmatch(r'/github/(calendar|repos)/([a-zA-Z0-9][a-zA-Z0-9-]{0,38}(?:/[a-zA-Z0-9_.-]{1,100})?)',urlsplit(self.path).path)
        if not match or match[2].endswith(('/.','/..')):return self.send_error(404)
        try:
            payload=json.dumps(calendar(match[2].split('/')[0]) if match[1]=='calendar' else repos(match[2])).encode()
        except Exception:payload=b'null'
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin',origin or 'http://127.0.0.1:8873')
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(payload)

if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',8874),Handler).serve_forever()
