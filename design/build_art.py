"""Builds the streak artwork and the SnapStudy logo from SVG. Run: python3 design/build_art.py (needs rsvg-convert)."""
import math, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent

OUTER = "M262 26 C292 108 430 170 434 306 C440 418 360 488 256 488 C152 488 76 420 80 318 C82 254 108 212 146 184 C148 230 168 254 196 262 C176 172 204 90 262 26 Z"
INNER = "M270 194 C290 256 360 294 356 370 C353 432 310 466 256 466 C200 466 156 428 158 370 C159 328 184 298 212 274 C213 306 227 322 245 327 C237 280 245 230 270 194 Z"
CORE = "M260 326 C276 362 308 382 308 418 C308 447 285 463 256 463 C227 463 205 446 205 418 C205 387 236 364 260 326 Z"

def svg(body, size=512, defs=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}"><defs>{defs}</defs>{body}</svg>'

def grad(name, *stops, x2=0, y2=1):
    inner = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{name}" x1="0" y1="0" x2="{x2}" y2="{y2}">{inner}</linearGradient>'

def render(markup, path, px):
    out = ROOT / path
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["rsvg-convert", "-w", str(px), "-h", str(px), "-o", str(out)], input=markup.encode(), check=True)

# Flame layers share one canvas so they stack exactly and can move independently.
SHINE = '<path d="M116 340 C112 306 118 280 132 258" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="16" stroke-linecap="round"/>'

def flame_layers(prefix, outer, inner, core, shine=True):
    render(svg(f'<path d="{OUTER}" fill="url(#o)"/>' + (SHINE if shine else ""), defs=grad("o", *outer)), f"assets/streak/{prefix}-outer.png", 384)
    render(svg(f'<path d="{INNER}" fill="url(#i)"/>', defs=grad("i", *inner)), f"assets/streak/{prefix}-inner.png", 384)
    render(svg(f'<path d="{CORE}" fill="url(#c)"/>', defs=grad("c", *core)), f"assets/streak/{prefix}-core.png", 384)

LIT_OUTER = ((0, "#62D6FF"), (.55, "#2493F5"), (1, "#1553D6"))
LIT_INNER = ((0, "#B5F1FF"), (1, "#2FBBF7"))
LIT_CORE = ((0, "#FFFFFF"), (1, "#D5F6FF"))
UNLIT_OUTER = ((0, "#C3CFDB"), (1, "#8C9DB0"))
UNLIT_INNER = ((0, "#E1E8F0"), (1, "#B5C3D2"))
UNLIT_CORE = ((0, "#FFFFFF"), (1, "#E3EAF2"))
flame_layers("lit", LIT_OUTER, LIT_INNER, LIT_CORE)
flame_layers("unlit", UNLIT_OUTER, UNLIT_INNER, UNLIT_CORE, shine=False)

render(svg('<circle cx="256" cy="256" r="256" fill="url(#g)"/>', defs='<radialGradient id="g"><stop offset="0" stop-color="#8FE6FF" stop-opacity=".85"/><stop offset=".55" stop-color="#35AEFF" stop-opacity=".28"/><stop offset=".9" stop-color="#35AEFF" stop-opacity="0"/><stop offset="1" stop-color="#35AEFF" stop-opacity="0"/></radialGradient>'), "assets/streak/glow.png", 384)

# Day markers for the week strip.
def day(name, body, defs=""):
    render(svg(body, defs=defs), f"assets/streak/{name}.png", 120)

arms = "".join(f'<g transform="rotate({a} 256 256)"><path d="M256 256V112M256 162l-42-40M256 162l42-40"/></g>' for a in range(0, 360, 60))
day("day-frozen",
    '<circle cx="256" cy="256" r="240" fill="url(#f)"/>'
    f'<g stroke="#2A7FD0" stroke-width="30" stroke-linecap="round" fill="none">{arms}</g>',
    grad("f", (0, "#F2FCFF"), (1, "#A9DCFA")))

# Home screen widget: the three layers flattened, since widgets cannot animate.
def widget_flame(name, outer, inner, core):
    render(svg(f'<path d="{OUTER}" fill="url(#o)"/><path d="{INNER}" fill="url(#i)"/><path d="{CORE}" fill="url(#c)"/>',
               defs=grad("o", *outer) + grad("i", *inner) + grad("c", *core)), f"assets/streak/{name}.png", 192)

widget_flame("widget-lit", LIT_OUTER, LIT_INNER, LIT_CORE)
widget_flame("widget-unlit", UNLIT_OUTER, UNLIT_INNER, UNLIT_CORE)

# Picture shown in the Android widget picker.
render(svg('<rect width="512" height="512" rx="110" fill="#0B2A5B"/>'
           f'<g transform="translate(20 70) scale(.5)"><path d="{OUTER}" fill="url(#o)"/><path d="{INNER}" fill="url(#i)"/><path d="{CORE}" fill="url(#c)"/></g>'
           '<g fill="#fff" font-family="sans-serif" font-weight="bold"><text x="270" y="290" font-size="200">7</text></g>'
           '<text x="256" y="400" fill="#9FE3FF" font-family="sans-serif" font-weight="bold" font-size="56" text-anchor="middle">day streak</text>',
           defs=grad("o", *LIT_OUTER) + grad("i", *LIT_INNER) + grad("c", *LIT_CORE)), "assets/streak/widget-preview.png", 384)

# ---- Logo: a flashcard caught in a viewfinder, with a snap bolt cut through it. ----
BOLT = "M290 142 L190 280 H250 L222 374 L326 232 H264 Z"

def corners(color, inset=92, arm=62, width=30, radius=36):
    a, b = inset, 512 - inset
    paths = [
        f"M{a} {a+arm+radius}V{a+radius}Q{a} {a} {a+radius} {a}H{a+arm+radius}",
        f"M{b-arm-radius} {a}H{b-radius}Q{b} {a} {b} {a+radius}V{a+arm+radius}",
        f"M{b} {b-arm-radius}V{b-radius}Q{b} {b} {b-radius} {b}H{b-arm-radius}",
        f"M{a+arm+radius} {b}H{a+radius}Q{a} {b} {a} {b-radius}V{b-arm-radius}",
    ]
    return f'<path d="{"".join(paths)}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>'

def mark(scale=1.0):
    body = (
        corners("#9BE4FF")
        + '<rect x="166" y="132" width="196" height="256" rx="34" fill="#8FD8FF" opacity=".75" transform="rotate(15 256 262)"/>'
        + '<rect x="152" y="128" width="208" height="264" rx="36" fill="#fff"/>'
        + f'<path d="{BOLT}" fill="url(#b)" stroke="url(#b)" stroke-width="10" stroke-linejoin="round"/>'
    )
    offset = 256 * (1 - scale)
    return f'<g transform="translate({offset} {offset}) scale({scale})">{body}</g>'

DEFS = grad("bg", (0, "#2FA8FF"), (.55, "#1C6FF0"), (1, "#1240B8"), x2=.6) + grad("b", (0, "#2FA8FF"), (1, "#1240B8"))
# Store icon: full bleed, the platform applies its own mask.
render(svg(f'<rect width="512" height="512" fill="url(#bg)"/>{mark()}', defs=DEFS), "assets/icon.png", 1024)
# Android adaptive foreground: transparent, kept inside the safe zone.
render(svg(mark(.78), defs=DEFS), "assets/adaptive-icon.png", 1024)
# Rounded version for the splash screen, favicon and in-app mark.
rounded = svg(f'<rect width="512" height="512" rx="118" fill="url(#bg)"/>{mark()}', defs=DEFS)
render(rounded, "assets/logo.png", 512)
render(rounded, "assets/favicon.png", 96)
