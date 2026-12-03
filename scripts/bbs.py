"""Build the dated BBS directory from reviewed historical listings."""
import csv
import re
from html import escape

ISSUES = {
    "1985-07": ("July 1985", "80 Micro", "47", "https://colorcomputerarchive.com/repo/Documents/Magazines/80%20Micro/1985/80%20Micro%20-%208507%20-%20July%201985.pdf#page=49"),
    "1992-03": ("March 1992", "The Computer Paper", "61", "https://archive.computerhistory.org/resources/access/text/2023/11/102803716-05-002-acc.pdf#page=61"),
}


def render_directory(stage):
    folder = stage / "bbs-directory"
    with (folder / "boards.csv").open(encoding="utf-8", newline="") as stream:
        boards = list(csv.DictReader(stream))
    table = []
    row_ids = set()
    for board in boards:
        date, publication, page, source = ISSUES[board["issue"]]
        name, place, province, code, note = (escape(board[key]) for key in ("name", "place", "province", "code", "note"))
        row_id = 'bbs-' + re.sub(r'[^a-z0-9]+', '-', f"{board['issue']}-{board['place']}-{board['name']}".lower()).strip('-')
        if row_id in row_ids:
            raise ValueError(f'Duplicate listing anchor {row_id}')
        row_ids.add(row_id)
        table.append(f'<tr id="{row_id}"><td>{name}</td><td>{place}, {province}</td><td>{code or "—"}</td><td>{note}</td>'
                     f'<td><a href="{source}">{publication}, {date}, p. {page}</a></td></tr>')
    title = "Canadian dial-up bulletin board directories, 1985 and 1992"
    description = "Find early Canadian bulletin boards by city, historic area code or computer. Follow the listings back to the original magazine pages."
    page = f"""<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · FreeNet Echo</title><meta name="description" content="{description}">
<link rel="canonical" href="https://coolcode.ca/freenet-echo/bbs-directory/"><link rel="stylesheet" href="../style.css">
<script defer src="./filter.js"></script></head><body><a class="skip" href="#directory">Skip to listings</a><header>
<nav><a href="../">FreeNet Echo</a><a href="https://coolcode.ca/">CoolCode.ca</a></nav><div class="hero"><h1>{title}</h1><p class="intro">{description}</p></div></header>
<main><section class="box" id="directory"><h2>Boards in print</h2><p>In July 1985, <em>80 Micro</em> listed Forum-80 in Vancouver and the name RCP/M in Edmonton, Hamilton and Toronto. By March 1992, the Lower Mainland edition of <em>The Computer Paper</em> identified systems for Amiga, Atari, Commodore and Macintosh callers.</p>
<label id="search-tools" hidden>Find a board, place, platform or year<input type="search" id="board-search" placeholder="Try Hamilton, Amiga or 1985"></label>
<p id="count" role="status">{len(boards)} selected listings.</p><div class="scroll"><table><thead><tr><th>Board</th><th>Published coverage</th><th>Historic area code</th><th>Directory detail</th><th>Printed source</th></tr></thead><tbody>{''.join(table)}</tbody></table></div></section>
<section class="box"><h2>Where callers connected</h2><figure><img src="./cities.png" width="1100" height="390" style="width:100%;height:auto" alt="Map of five cities named in the 1985 sample, from Vancouver and Edmonton to Hamilton, Toronto and Ottawa."><figcaption>Dots mark cities in the 1985 selection. The 1992 edition gives a calling region for these boards, so those rows have no city pin. Basemap and city positions from <a href="https://www.naturalearthdata.com/">Natural Earth</a>.</figcaption></figure></section>
<section class="box"><h2>Reading an old listing</h2><p>A listing shows that a directory printed a board’s name in that issue. It cannot establish the board’s launch date, shutdown date or exact host address. These selected entries omit dial-in numbers. Several communities could use the same board name.</p>
<p><a href="./boards.csv" download>Download these listings (CSV)</a> · <a href="../">Compare the later FreeNets</a> · <a href="https://coolcode.ca/prefixdiary/area-code-history/">Trace the area code splits</a> · <a href="https://coolcode.ca/signalrelics/canadian-makers/">Explore Canadian communications hardware</a></p></section></main></body></html>"""
    (folder / "index.html").write_text(page, encoding="utf-8")
