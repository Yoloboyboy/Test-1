"""Read-only relay for existing public-data loaders; never forwards private uploads.
Exact host/path allowlist and redirect validation prevent an arbitrary URL proxy.
"""
import json
from urllib.parse import urlparse
from urllib.request import Request, HTTPRedirectHandler, build_opener

ALLOWED = {'api.pdok.nl': ('/kadaster/bgt/ogc/v1/', '/kadaster/bag/ogc/v2/'),
           'data.3dbag.nl': ('/api/BAG3D/wfs',)}


def validate_url(url):
    p=urlparse(url)
    if p.scheme!='https' or p.username or p.password or p.port not in {None,443}:
        raise ValueError('Public-data URL is not allowed.')
    if p.hostname not in ALLOWED or not any(p.path.startswith(prefix) for prefix in ALLOWED[p.hostname]):
        raise ValueError('Only configured public PDOK/3DBAG endpoints are allowed.')
    return url


class SafeRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        validate_url(newurl)
        return super().redirect_request(req,fp,code,msg,headers,newurl)


def fetch_public(url):
    req=Request(validate_url(url),headers={'Accept':'application/geo+json, application/json','User-Agent':'DigitalTwinVeenendaal/2.0'})
    with build_opener(SafeRedirect()).open(req,timeout=20) as response:
        data=response.read(20*1024*1024+1)
    if len(data)>20*1024*1024:raise ValueError('Public response too large; request a smaller page.')
    return json.loads(data)
