# Chess piece set licenses

`cburnett/`, `merida/` and `mpchess/` are third-party assets bundled with Chegga Web.
They are **not** original to this project and are **not** Chess.com's
piece art. They are the same freely-licensed sets distributed by Lichess
(github.com/lichess-org/lila, `public/piece/`).

| Directory | Author | License |
|-----------|--------|---------|
| `cburnett/` | Colin M.L. Burnett (https://en.wikipedia.org/wiki/User:Cburnett) | GPLv2+ (https://www.gnu.org/licenses/gpl-2.0.txt) |
| `merida/`   | Armando Hernandez Marroquin | GPLv2+ (https://www.gnu.org/licenses/gpl-2.0.txt) |
| `mpchess/`  | Maxime Chupin (https://github.com/chupinmaxime) | GPLv3+ (https://www.gnu.org/licenses/gpl-3.0.txt) |

The `cburnett/` and `merida/` SVG files are licensed under the GNU General
Public License, version 2 or (at your option) any later version
(https://www.gnu.org/licenses/gpl-2.0.txt). The `mpchess/` files, taken
unchanged from Lichess on 2026-12-07, are under the GNU General Public
License, version 3 or later (https://www.gnu.org/licenses/gpl-3.0.txt).
Chegga shows mpchess to visitors who connected a Chess.com account.

## `chegga/`

Original to this project, drawn 2026-12-07 for Chegga's own look (ivory and
graphite with a gold line on the dark side). Every shape is written out in
`web/scripts/make-chegga-pieces.py`; no outside source. Licensed the same
as the rest of Chegga Web.

## `modern/`

Original to this project, added 2026-09-14. Flat geometric-primitive
silhouettes (circles/rects/polygons, no curves traced or adapted from any
existing piece set), generated for Chegga Web specifically to add piece
variety without a third-party licensing question. No external source,
no attribution required. Licensed the same as the rest of Chegga Web.

The rest of Chegga Web is a separate work; the third-party image files
above are aggregated with it, not derived from it.
