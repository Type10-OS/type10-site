# Website of Type10 OS

The pages at https://type10.org. Plain HTML, CSS and a few small scripts: no build step, no packages, no keys. Change a file, look at it, publish.

| Path | Content |
|---|---|
| `index.html`, `install.html`, `develop.html`, `community.html` | The pages. Header and footer are repeated in each on purpose |
| `404.html` | For addresses that do not exist |
| `css/site.css` | All styles. Colours and sizes are at the top |
| `js/community.js` | The lists of forks and projects, read from GitHub in the visitor's browser |
| `js/motion.js` | Starts the moving drawings of the swipes in `index.html`. The drawings are in the page, their movement is in `css/site.css` |
| `js/release.js` | Shows the latest release in `install.html`, read from GitHub |
| `js/system.js` | Preselects the visitor's system in `install.html`. The choice itself is HTML and CSS |
| `js/phone.js`, `vendor/` | The live phone, and the pinned library it uses with its licence |
| `assets/` | Typeface with its licence, drawings, `share.png` for link previews, and [screenshots](assets/screens/LIST.md). `screen.webp` is the screen that the live phone shows; it contains no time, because `js/phone.js` draws the current one. `titan2elite.webp` is the live phone at rest, drawn with `?still` once on black and once on white, which gives the transparent ground; create it again if its look changes, under a new name, because browsers keep the old file for a while |
| `CNAME`, `.nojekyll` | For GitHub Pages: the address, and that the files are served as they are |
| `check.py` | Checks the site |

## Look and check

```
python3 -m http.server      # then open http://localhost:8000
python3 check.py            # needs Python 3 and nothing else
```

`check.py --words FILE` also searches for the words in FILE, one in each line. Keep names and other private words in such a file outside this folder.

## Rules

- All text is in the HTML and can be read without scripts. If the live phone or a list fails, a picture or a link stays.
- The site asks no other server for anything, except `api.github.com` for the lists and the latest release. No cookies, no counting of visitors.
- The pages state facts, each once. No instructions for using the page, no slogans, no repeated warnings.
- Commands that unlock, write or erase the phone are only in `install.html`, and are the same as in [docs/install.md](https://github.com/Type10-OS/titan2elite/blob/main/docs/install.md) of the system. If a command or a linked heading changes in one of them, change the other.
- What is missing is named once, as a task that people can take on, under *Contribute* in `develop.html`. What was not tested is not described as working.
- `index.html` makes people curious and leads to GitHub. Details are in `install.html`, `develop.html` and the README of the system.
- Nothing about people or places: no names, no dates of tests, no metadata in pictures.

## After a release

Compare the firmware version and the limits in `install.html` with the README of the system. In `index.html` and `develop.html`, check the versions of LineageOS and Android and the list *Contribute*.

## Your own copy

Replace:

- the name, and the links to `github.com/Type10-OS`
- `OWNER` in `js/community.js`
- the address `type10.org` in `CNAME`, in `og:image` at the top of four pages, and in `OWN` in `check.py`
- `<base href="/">` in `404.html`, if the site has no domain of its own: it must be the folder of the site, such as `/repository/`

## Licence

MIT, see [LICENSE](LICENSE). The typeface Mona Sans is under the [SIL Open Font License](assets/fonts/OFL.txt), three.js under the MIT licence in its folder.
