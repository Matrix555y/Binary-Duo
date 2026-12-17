"""Build country shards of GeoNames cities500 (CC BY 4.0). Run from repository root."""
import collections
import io
import pathlib
import re
import sys
import urllib.request
import zipfile

source = "https://download.geonames.org/export/dump/"
def load(name):
    if len(sys.argv) > 1:
        return (pathlib.Path(sys.argv[1]) / name).read_bytes()
    with urllib.request.urlopen(source + name, timeout=90) as response:
        return response.read()

countries = {line.split("\t")[0] for line in load('countryInfo.txt').decode().splitlines()
             if not line.startswith('#') and line.strip()}
places = collections.defaultdict(list)
with zipfile.ZipFile(io.BytesIO(load("cities500.zip"))) as archive:
    for line in archive.open("cities500.txt"):
        row = line.decode().split("\t")
        country = row[8]
        if not re.fullmatch('[A-Z]{2}', country):
            continue
        # GeoNames does not tag the language of these aliases. Keep them for search only.
        aliases = [a for a in row[3].split(',') if re.search('[А-Яа-яЁё]', a)]
        names = list(dict.fromkeys([row[1], row[2], *aliases]))
        fields = [row[0], row[4], row[5], *names]
        places[country].append((int(row[14]), ",".join(x.replace(',', ' ') for x in fields)))

if len(places) < 200 or sum(map(len,places.values())) < 150000:
    raise ValueError("Неполный справочник GeoNames")
out = pathlib.Path('data/places')
out.mkdir(exist_ok=True)
for code in sorted(countries | places.keys()):
    if not re.fullmatch('[A-Z]{2}', code):
        continue
    rows = sorted(places[code], reverse=True)
    (out / (code + '.csv')).write_bytes(''.join(line + '\n' for _,line in rows).encode())
print(len(places), sum(map(len, places.values())))
