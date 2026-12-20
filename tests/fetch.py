import json,re,concurrent.futures,logging
from pathlib import Path
from scrapling.fetchers import Fetcher
logging.disable(logging.CRITICAL)
out=Path('.samples')
out.mkdir(exist_ok=True)
urls=json.loads(Path('tests/urls.json').read_text('utf-8-sig'))
urls.update(json.loads(Path('tests/holdout.json').read_text('utf-8-sig')))
def fetch(it):
 i,url=it
 try:
  r=Fetcher.get(url,timeout=9,retries=1)
  if r.status!=200: return
  t=r.css('title::text').get() or ''
  x=r.css("body")[0].get_all_text(separator="\n",strip=True,ignore_tags=('script','style','noscript','footer','nav'))
  if '报名' in x and len(x)>500:
   (out/f'{i}.json').write_text(json.dumps(dict(title=t,text=x,url=url),ensure_ascii=False),'utf8')
 except Exception as e:
  print(i,str(e)[:120])
with concurrent.futures.ThreadPoolExecutor(5) as p:list(p.map(fetch,urls.items()))
print(len(list(out.glob('[0-9]*.json'))))
