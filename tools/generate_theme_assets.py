#!/usr/bin/env python3
"""Generate small, glossy, local SVG game pieces for the later Saga worlds."""
from pathlib import Path
from xml.sax.saxutils import escape

OUT = Path(__file__).resolve().parents[1] / "images"

# id: (world, form, main color, highlight, shadow)
ART = {
    "flower_rose": ("flower", "rose", "#f34d68", "#ffd5dd", "#a91442"),
    "flower_tulip": ("flower", "tulip", "#f26c9a", "#ffe0eb", "#b72a64"),
    "flower_daisy": ("flower", "daisy", "#fff5df", "#ffffff", "#e8a82e"),
    "flower_sunflower": ("flower", "sunflower", "#ffc83d", "#fff0a0", "#a95c23"),
    "flower_lotus": ("flower", "lotus", "#f38cce", "#ffe4f6", "#a744a5"),
    "flower_bouquet": ("flower", "bouquet", "#e88bbe", "#fff0dd", "#8d4a7f"),
    "relic_teacup": ("relic", "cup", "#9b70db", "#f4e8ff", "#5b3d91"),
    "relic_storybook": ("relic", "book", "#4c86d8", "#d9f0ff", "#284c99"),
    "relic_books": ("relic", "books", "#58a66a", "#e1ffd9", "#35623f"),
    "relic_vase": ("relic", "vase", "#e4a03e", "#fff0b2", "#9a5728"),
    "relic_key": ("relic", "key", "#f2c95a", "#fff6ce", "#9d681f"),
    "relic_compass": ("relic", "compass", "#7aa6bf", "#e7f8ff", "#365d78"),
    "cafe_cupcake": ("cafe", "cupcake", "#ef8fc3", "#fff0fa", "#a34e89"),
    "cafe_donut": ("cafe", "donut", "#c97b49", "#ffe1a6", "#7b422d"),
    "cafe_icecream": ("cafe", "icecream", "#8bc9ef", "#fff4da", "#4a78b3"),
    "cafe_burger": ("cafe", "burger", "#e3a14c", "#fff0b5", "#8f4d2e"),
    "cafe_coffee": ("cafe", "coffee", "#8a573b", "#f7e2bb", "#4d3029"),
    "cafe_cookie": ("cafe", "cookie", "#dca15c", "#fff0c2", "#87502c"),
    "wildlife_panda": ("wildlife", "panda", "#f5f6f7", "#ffffff", "#29364d"),
    "wildlife_cat": ("wildlife", "cat", "#e8ae74", "#fff0c9", "#925638"),
    "wildlife_dog": ("wildlife", "dog", "#d99b63", "#fff0ce", "#78472f"),
    "wildlife_bird": ("wildlife", "bird", "#67cce5", "#eaffff", "#317ba5"),
    "wildlife_fish": ("wildlife", "fish", "#5bc9d1", "#e6ffff", "#237e9a"),
    "wildlife_shell": ("wildlife", "shell", "#f0a6b8", "#fff1df", "#a95479"),
    "bubble_rainbow": ("bubble", "rainbow", "#8ad8ec", "#ffffff", "#6687d9"),
    "bubble_ruby": ("bubble", "ruby", "#f45a6e", "#ffe3e5", "#a92548"),
    "bubble_sapphire": ("bubble", "sapphire", "#5795ee", "#e3f7ff", "#354fa7"),
    "bubble_emerald": ("bubble", "emerald", "#59c98a", "#e2ffdb", "#28744c"),
    "bubble_amethyst": ("bubble", "amethyst", "#a477e8", "#f4e5ff", "#5d3eab"),
    "bubble_sun": ("bubble", "sun", "#ffcd4d", "#fff8cd", "#c7772e"),
    "arcane_potion": ("arcane", "potion", "#a375e6", "#f5eaff", "#58358f"),
    "arcane_sword": ("arcane", "sword", "#98ddec", "#f3ffff", "#4a658e"),
    "arcane_shield": ("arcane", "shield", "#5fa9df", "#e2f5ff", "#345b9c"),
    "arcane_skull": ("arcane", "skull", "#e4e1d6", "#fffbed", "#827a86"),
    "arcane_crystal": ("arcane", "crystal", "#bb80ee", "#fff0ff", "#683bb4"),
    "arcane_scroll": ("arcane", "scroll", "#e9c16c", "#fff6d5", "#a96f36"),
    "gem_opal": ("gem", "opal", "#6bd6d2", "#f8ffff", "#596fc6"),
}

DEFS = '''<defs>
  <linearGradient id="body" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="{light}"/><stop offset=".42" stop-color="{main}"/><stop offset="1" stop-color="{dark}"/></linearGradient>
  <radialGradient id="gloss" cx=".28" cy=".2" r=".72"><stop stop-color="#fff" stop-opacity=".88"/><stop offset=".42" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff1a7"/><stop offset=".48" stop-color="#f0b845"/><stop offset="1" stop-color="#ad6929"/></linearGradient>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#382349" flood-opacity=".28"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="2"/></filter>
</defs>'''


def flower(form, main, light, dark):
    stem = '<path d="M128 126 Q118 170 132 218" fill="none" stroke="#438b4e" stroke-width="12" stroke-linecap="round"/><path d="M126 174 Q91 150 82 164 Q95 190 128 190Z" fill="#6fc35e" stroke="#397d49" stroke-width="5"/><path d="M130 197 Q163 169 178 181 Q165 208 131 213Z" fill="#74ce62" stroke="#397d49" stroke-width="5"/>'
    if form == "bouquet":
        return '<path d="M68 143 L188 143 L161 231 Q128 250 95 231Z" fill="url(#body)" stroke="#744977" stroke-width="6"/><path d="M79 158 L177 158" stroke="#ffe1a4" stroke-width="7" stroke-linecap="round"/>' + stem + _flower_head(90, 94, "#f65a78", "#ffe2eb", 9) + _flower_head(164, 88, "#ffd34d", "#fff0ae", 11) + _flower_head(127, 64, "#a979e8", "#f0e1ff", 8)
    if form == "rose":
        petals = '<path d="M79 118 C56 88 81 53 108 70 C106 40 151 36 159 70 C190 59 210 94 184 116 C198 146 163 164 143 144 C118 169 80 150 91 126Z" fill="url(#body)" stroke="#9c2851" stroke-width="6"/><path d="M103 111 C91 88 113 72 127 89 C126 69 151 67 158 87 C178 81 185 103 168 115 C177 134 151 145 139 128 C122 145 104 132 117 117Z" fill="{light}" stroke="#bc3d62" stroke-width="4"/><path d="M126 111 C120 97 140 91 146 105 C157 115 142 128 131 122Z" fill="{main}"/>' .format(main=main,light=light)
        return stem + petals
    if form == "tulip":
        petals = '<path d="M76 122 Q70 68 92 48 Q105 69 127 78 Q137 51 157 46 Q175 75 181 122 Q165 151 128 151 Q91 149 76 122Z" fill="url(#body)" stroke="#a83d70" stroke-width="6"/><path d="M91 101 Q107 74 127 88 Q147 68 166 99" fill="none" stroke="{light}" stroke-width="10" stroke-linecap="round" opacity=".8"/>'.format(light=light)
        return stem + petals
    count = 16 if form == "sunflower" else 12 if form == "daisy" else 10
    petals = ''.join(f'<ellipse cx="128" cy="87" rx="17" ry="43" transform="rotate({i*360/count} 128 115)" fill="url(#body)" stroke="{dark}" stroke-width="3"/>' for i in range(count))
    center = '<circle cx="128" cy="115" r="30" fill="url(#gold)" stroke="#9b5a2b" stroke-width="6"/><circle cx="118" cy="105" r="6" fill="#fff5b8" opacity=".8"/><circle cx="139" cy="123" r="5" fill="#8b4a24" opacity=".8"/>' if form == "sunflower" else '<circle cx="128" cy="115" r="25" fill="url(#gold)" stroke="#c78327" stroke-width="5"/><circle cx="119" cy="106" r="7" fill="#fff" opacity=".75"/>'
    return stem + petals + center


def _flower_head(x, y, color, light, petals):
    out = ''.join(f'<ellipse cx="{x}" cy="{y-13}" rx="9" ry="22" transform="rotate({i*360/petals} {x} {y})" fill="{color}" stroke="#874f8a" stroke-width="2"/>' for i in range(petals))
    return out + f'<circle cx="{x}" cy="{y}" r="10" fill="{light}" stroke="#bd822e" stroke-width="3"/>'


def relic(form, main, light, dark):
    if form in ("book", "books"):
        stack = form == "books"
        pages = '<path d="M57 183 L127 201 L195 183 L195 211 L127 229 L57 211Z" fill="#d9535e" stroke="#704043" stroke-width="6"/><path d="M126 201 L126 226" stroke="#ffe3a1" stroke-width="5"/>' if stack else ''
        cover = "#bd704f" if stack else "url(#body)"
        book = f'<g filter="url(#shadow)"><path d="M45 94 Q84 72 126 94 L126 202 Q83 181 45 202Z" fill="{cover}" stroke="#654083" stroke-width="7"/><path d="M126 94 Q170 72 211 94 L211 202 Q169 181 126 202Z" fill="url(#body)" stroke="#654083" stroke-width="7"/><path d="M126 96 L126 199" stroke="#fff2d7" stroke-width="7"/><path d="M59 112 Q88 98 111 111 M59 129 Q88 115 111 128 M142 113 Q171 98 196 112 M142 130 Q171 115 196 129" fill="none" stroke="#fff4da" stroke-width="5" stroke-linecap="round"/>{pages}</g>'
        return book
    if form == "cup":
        return '<path d="M60 92 L176 92 L163 178 Q155 202 119 202 Q82 202 73 178Z" fill="url(#body)" stroke="#714c8c" stroke-width="7"/><path d="M174 109 Q220 99 210 145 Q202 171 166 160" fill="none" stroke="url(#gold)" stroke-width="13"/><ellipse cx="118" cy="92" rx="59" ry="17" fill="{light}" stroke="#714c8c" stroke-width="6"/><path d="M92 121 Q108 108 128 121" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><ellipse cx="121" cy="218" rx="66" ry="11" fill="url(#gold)" stroke="#9b682e" stroke-width="4"/>'.format(light=light)
    if form == "vase":
        return '<path d="M99 53 L157 53 L150 94 Q181 126 175 177 Q171 222 128 225 Q84 222 80 177 Q75 126 106 94Z" fill="url(#body)" stroke="#79502c" stroke-width="7"/><path d="M102 60 L154 60 M91 145 Q128 164 165 145" fill="none" stroke="url(#gold)" stroke-width="9" stroke-linecap="round"/><path d="M107 119 Q128 100 149 119" fill="none" stroke="{light}" stroke-width="8" stroke-linecap="round"/>'.format(light=light)
    if form == "key":
        return '<circle cx="83" cy="98" r="42" fill="none" stroke="url(#gold)" stroke-width="18"/><circle cx="83" cy="98" r="21" fill="none" stroke="#fff0aa" stroke-width="6"/><path d="M115 127 L204 216 M164 174 L144 194 M185 195 L167 215" fill="none" stroke="url(#gold)" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><path d="M118 129 L205 216" stroke="#fff0ba" stroke-width="5" stroke-linecap="round"/> '
    if form == "compass":
        return '<circle cx="128" cy="128" r="94" fill="url(#gold)" stroke="#754822" stroke-width="9"/><circle cx="128" cy="128" r="72" fill="url(#body)" stroke="#fff0b9" stroke-width="8"/><circle cx="128" cy="128" r="8" fill="#fff8d5"/><path d="M128 61 L146 124 L128 111 L109 192 L117 127Z" fill="#e34a59" stroke="#713c6e" stroke-width="4"/><path d="M128 61 L117 127 L128 111 L146 124Z" fill="#fff8dc"/> '
    return ''


def cafe(form, main, light, dark):
    if form == "cupcake":
        return '<path d="M70 121 L186 121 L168 213 Q128 231 88 213Z" fill="url(#body)" stroke="#8c456f" stroke-width="7"/><path d="M90 152 L170 152 M96 178 L164 178" stroke="#ffe5ab" stroke-width="7"/><path d="M65 124 C53 101 68 82 91 85 C93 53 131 45 143 72 C169 53 194 73 184 100 C209 112 187 137 168 136 L85 136 C70 136 61 132 65 124Z" fill="{light}" stroke="#9a5382" stroke-width="7"/><circle cx="128" cy="75" r="14" fill="#e5425d" stroke="#a62945" stroke-width="4"/><path d="M128 61 Q126 48 138 45" stroke="#5d9b50" stroke-width="6" fill="none"/>'.format(light=light)
    if form == "donut":
        return '<circle cx="128" cy="132" r="85" fill="url(#body)" stroke="#75462e" stroke-width="8"/><circle cx="128" cy="132" r="31" fill="#ffe9c4" stroke="#87502d" stroke-width="7"/><path d="M57 115 Q75 54 135 53 Q185 57 202 106 Q167 92 147 107 Q125 91 106 108 Q84 94 57 115Z" fill="{light}" stroke="#a65088" stroke-width="6"/><path d="M86 76 L92 91 M128 65 L132 80 M167 80 L160 94 M180 113 L169 115" stroke="#f5d94e" stroke-width="7" stroke-linecap="round"/>'.format(light=light)
    if form == "icecream":
        return '<path d="M82 130 L174 130 L132 223Z" fill="url(#gold)" stroke="#9a5e38" stroke-width="7"/><path d="M94 161 L164 161 M105 187 L153 187" stroke="#c7823b" stroke-width="5"/><circle cx="105" cy="116" r="43" fill="{main}" stroke="#4f78aa" stroke-width="6"/><circle cx="151" cy="111" r="43" fill="{light}" stroke="#5a82b4" stroke-width="6"/><circle cx="128" cy="78" r="43" fill="#f78bb1" stroke="#a64b78" stroke-width="6"/><path d="M105 64 Q116 53 126 62" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'.format(main=main,light=light)
    if form == "burger":
        return '<path d="M49 119 Q54 62 128 57 Q201 61 207 119Z" fill="url(#gold)" stroke="#92502e" stroke-width="8"/><path d="M54 122 L203 122 L190 142 L67 142Z" fill="#68b957" stroke="#387546" stroke-width="5"/><path d="M61 144 L194 144 L184 162 L72 162Z" fill="#f4d24e" stroke="#bc7733" stroke-width="5"/><path d="M67 163 L187 163 L174 184 L80 184Z" fill="#a83f46" stroke="#793041" stroke-width="5"/><path d="M66 187 Q128 224 190 187 L184 209 Q128 238 73 209Z" fill="#e9a34f" stroke="#92502e" stroke-width="7"/><circle cx="97" cy="84" r="4" fill="#fff4c8"/><circle cx="144" cy="76" r="4" fill="#fff4c8"/><circle cx="169" cy="96" r="4" fill="#fff4c8"/>'
    if form == "coffee":
        return '<path d="M64 101 L178 101 L169 191 Q164 214 120 214 Q76 214 72 191Z" fill="url(#body)" stroke="#70412c" stroke-width="8"/><path d="M176 118 Q214 108 210 151 Q206 176 169 169" fill="none" stroke="url(#gold)" stroke-width="13"/><ellipse cx="121" cy="104" rx="58" ry="18" fill="#f6e6c8" stroke="#70412c" stroke-width="7"/><ellipse cx="121" cy="104" rx="41" ry="10" fill="#6b382b"/><path d="M108 104 Q120 88 135 104 Q120 119 108 104Z" fill="#ffe7a8"/><path d="M102 72 Q91 57 103 42 M134 72 Q123 56 136 40" fill="none" stroke="#fff6e2" stroke-width="7" stroke-linecap="round"/><ellipse cx="122" cy="224" rx="67" ry="10" fill="url(#gold)"/>'
    return '<path d="M54 130 Q55 72 128 67 Q204 72 203 134 Q199 203 126 203 Q54 198 54 130Z" fill="url(#body)" stroke="#85502d" stroke-width="8"/><circle cx="91" cy="110" r="7" fill="#9a582e"/><circle cx="151" cy="91" r="6" fill="#9a582e"/><circle cx="169" cy="146" r="7" fill="#9a582e"/><circle cx="110" cy="167" r="6" fill="#9a582e"/><circle cx="139" cy="131" r="6" fill="#9a582e"/><path d="M78 102 Q97 84 113 94" fill="none" stroke="#fff2c8" stroke-width="9" stroke-linecap="round"/>'


def wildlife(form, main, light, dark):
    if form in ("panda", "cat", "dog"):
        if form == "cat": ears = '<path d="M64 98 L72 34 L119 75 M137 75 L186 34 L192 104Z" fill="url(#body)" stroke="#764a40" stroke-width="7"/><path d="M80 85 L83 53 L106 77 M151 76 L176 51 L175 83Z" fill="#f6a7a5"/>'
        elif form == "dog": ears = '<ellipse cx="70" cy="103" rx="31" ry="61" transform="rotate(-22 70 103)" fill="url(#body)" stroke="#704a36" stroke-width="7"/><ellipse cx="186" cy="103" rx="31" ry="61" transform="rotate(22 186 103)" fill="url(#body)" stroke="#704a36" stroke-width="7"/>'
        else: ears = '<circle cx="72" cy="75" r="34" fill="#273447"/><circle cx="184" cy="75" r="34" fill="#273447"/>'
        facefill = "#fff" if form == "panda" else "url(#body)"
        patch = '<ellipse cx="96" cy="129" rx="19" ry="25" transform="rotate(25 96 129)" fill="#273447"/><ellipse cx="160" cy="129" rx="19" ry="25" transform="rotate(-25 160 129)" fill="#273447"/>' if form == "panda" else ''
        return ears + f'<ellipse cx="128" cy="136" rx="83" ry="85" fill="{facefill}" stroke="{dark}" stroke-width="8"/>' + patch + '<ellipse cx="99" cy="131" rx="9" ry="13" fill="#273447"/><ellipse cx="157" cy="131" rx="9" ry="13" fill="#273447"/><circle cx="102" cy="127" r="3" fill="#fff"/><circle cx="160" cy="127" r="3" fill="#fff"/><ellipse cx="128" cy="162" rx="18" ry="13" fill="#593d42"/><path d="M128 174 Q116 190 103 181 M128 174 Q140 190 153 181" fill="none" stroke="#593d42" stroke-width="5" stroke-linecap="round"/><ellipse cx="77" cy="163" rx="14" ry="8" fill="#f28fa2" opacity=".7"/><ellipse cx="179" cy="163" rx="14" ry="8" fill="#f28fa2" opacity=".7"/>'
    if form == "bird":
        return '<ellipse cx="128" cy="138" rx="69" ry="73" fill="url(#body)" stroke="#3f6f97" stroke-width="8"/><path d="M82 133 Q44 117 60 169 Q86 171 108 151Z" fill="{light}" stroke="#3f6f97" stroke-width="5"/><circle cx="151" cy="111" r="10" fill="#fff"/><circle cx="154" cy="111" r="5" fill="#294664"/><path d="M177 132 L220 146 L178 159Z" fill="#f5b949" stroke="#9a622b" stroke-width="5"/><path d="M111 202 L100 224 M150 202 L159 224" stroke="#d78c38" stroke-width="7" stroke-linecap="round"/><path d="M118 55 Q129 28 140 55" fill="none" stroke="#f3bd4c" stroke-width="9" stroke-linecap="round"/>'.format(light=light)
    if form == "fish":
        return '<ellipse cx="117" cy="132" rx="74" ry="53" fill="url(#body)" stroke="#347a91" stroke-width="8"/><path d="M180 132 L229 91 L229 173Z" fill="{light}" stroke="#347a91" stroke-width="7"/><path d="M105 84 Q130 54 155 91" fill="{light}" stroke="#347a91" stroke-width="6"/><circle cx="84" cy="119" r="10" fill="#fff"/><circle cx="86" cy="120" r="5" fill="#34505c"/><path d="M98 157 Q126 174 153 153" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M113 100 Q99 132 118 163 M141 94 Q128 130 148 166" fill="none" stroke="{dark}" stroke-width="5" opacity=".72"/>'.format(light=light,dark=dark)
    if form == "shell":
        ribs = ''.join(f'<path d="M128 207 Q{30+i*16} 160 128 74" fill="none" stroke="#fff0dc" stroke-width="5" opacity=".8"/>' for i in range(7))
        return '<path d="M38 196 Q40 101 128 57 Q216 101 218 196 Q185 225 128 224 Q70 225 38 196Z" fill="url(#body)" stroke="#9b5070" stroke-width="8"/>' + ribs + '<path d="M42 193 Q128 225 214 193" fill="none" stroke="url(#gold)" stroke-width="12"/>'
    return ''


def bubble(form, main, light, dark):
    return f'<circle cx="128" cy="128" r="87" fill="url(#body)" stroke="{dark}" stroke-width="7"/><circle cx="128" cy="128" r="69" fill="url(#gloss)"/><path d="M75 113 Q82 70 123 62" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".9"/><path d="M79 163 Q125 207 179 167" fill="none" stroke="{light}" stroke-width="7" stroke-linecap="round" opacity=".68"/><circle cx="163" cy="86" r="8" fill="#fff" opacity=".9"/><circle cx="183" cy="109" r="4" fill="#fff" opacity=".8"/>'


def arcane(form, main, light, dark):
    if form == "potion":
        return '<path d="M99 48 L157 48 L157 88 L180 112 L194 193 Q192 217 128 220 Q64 217 62 193 L76 112 L99 88Z" fill="url(#body)" stroke="#574179" stroke-width="8"/><path d="M86 147 Q128 129 173 147 L183 194 Q128 216 73 194Z" fill="{main}" opacity=".88"/><path d="M104 49 L152 49 M101 71 L155 71" stroke="url(#gold)" stroke-width="9" stroke-linecap="round"/><path d="M92 123 Q110 112 121 121" stroke="#fff" stroke-width="9" stroke-linecap="round"/>'.format(main=main)
    if form == "sword":
        return '<path d="M128 28 L177 83 L143 159 L128 144 L111 160 L79 83Z" fill="url(#body)" stroke="#4f6988" stroke-width="7"/><path d="M128 39 L128 143 L111 159 L82 84Z" fill="#fff" opacity=".6"/><path d="M76 151 L181 113 L189 131 L83 169Z" fill="url(#gold)" stroke="#74502b" stroke-width="6"/><path d="M108 160 L148 195 L131 220 L91 182Z" fill="#8e4d73" stroke="#563753" stroke-width="7"/><circle cx="131" cy="205" r="13" fill="url(#gold)" stroke="#79502d" stroke-width="4"/>'
    if form == "shield":
        return '<path d="M128 34 Q170 62 205 60 L199 151 Q185 198 128 224 Q70 198 57 151 L51 60 Q91 62 128 34Z" fill="url(#body)" stroke="#354f89" stroke-width="9"/><path d="M128 52 L128 203 M70 77 Q100 76 128 58 Q156 76 188 77 L184 144 Q170 181 128 204 Q87 181 73 144Z" fill="none" stroke="url(#gold)" stroke-width="9"/><path d="M128 85 L145 119 L181 124 L154 149 L160 185 L128 168 L96 185 L102 149 L75 124 L111 119Z" fill="{light}" stroke="#fff" stroke-width="4"/>'.format(light=light)
    if form == "skull":
        return '<path d="M128 42 Q191 43 195 106 Q195 138 174 157 L172 194 L84 194 L82 157 Q61 138 61 106 Q65 43 128 42Z" fill="url(#body)" stroke="#777487" stroke-width="8"/><ellipse cx="98" cy="119" rx="20" ry="25" fill="#433f57"/><ellipse cx="157" cy="119" rx="20" ry="25" fill="#433f57"/><path d="M119 145 L128 130 L138 145 L133 162 L123 162Z" fill="#6b6576"/><path d="M96 180 L96 197 M116 180 L116 197 M137 180 L137 197 M158 180 L158 197" stroke="#766d7c" stroke-width="5"/><path d="M91 74 Q119 58 143 70" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".8"/>'
    if form == "crystal":
        return '<circle cx="128" cy="127" r="88" fill="url(#gold)" stroke="#73519a" stroke-width="8"/><circle cx="128" cy="127" r="70" fill="url(#body)" stroke="#fff1ff" stroke-width="6"/><path d="M129 68 L159 119 L132 188 L96 130Z" fill="{light}" stroke="#fff" stroke-width="5" opacity=".9"/><path d="M129 68 L132 188 M96 130 L159 119" stroke="#fff" stroke-width="4" opacity=".86"/><path d="M77 92 Q93 65 118 61" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>'.format(light=light)
    if form == "scroll":
        return '<path d="M76 58 Q98 42 128 58 Q158 42 180 58 L180 198 Q151 182 128 202 Q103 182 76 198Z" fill="url(#body)" stroke="#8e6333" stroke-width="8"/><path d="M95 94 L160 94 M95 119 L160 119 M95 144 L150 144 M95 168 L137 168" stroke="#aa6a3b" stroke-width="7" stroke-linecap="round"/><path d="M69 57 Q92 49 93 72 L93 184 Q91 207 69 196Z M187 57 Q164 49 163 72 L163 184 Q165 207 187 196Z" fill="url(#gold)" stroke="#986637" stroke-width="6"/><path d="M107 61 Q129 68 150 60" stroke="#fff3cb" stroke-width="7" fill="none"/>'
    return ''


def gem(main, light, dark):
    return '<path d="M54 94 L88 48 L167 48 L204 94 L130 218Z" fill="url(#body)" stroke="#4867a1" stroke-width="8" stroke-linejoin="round"/><path d="M54 94 L104 95 L130 218Z" fill="#fff" opacity=".29"/><path d="M104 95 L88 48 L167 48 L154 95Z" fill="{light}" opacity=".78"/><path d="M154 95 L204 94 L130 218Z" fill="{dark}" opacity=".34"/><path d="M88 48 L104 95 L154 95 L167 48 M104 95 L130 218 L154 95" fill="none" stroke="#fff" stroke-width="5" opacity=".78"/><path d="M76 88 Q92 68 116 69" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/>'.format(light=light,dark=dark)


def create_svg(asset_id, data):
    world, form, main, light, dark = data
    if world == "flower": art = flower(form, main, light, dark)
    elif world == "relic": art = relic(form, main, light, dark)
    elif world == "cafe": art = cafe(form, main, light, dark)
    elif world == "wildlife": art = wildlife(form, main, light, dark)
    elif world == "bubble": art = bubble(form, main, light, dark)
    elif world == "arcane": art = arcane(form, main, light, dark)
    else: art = gem(main, light, dark)
    content = DEFS.format(main=main, light=light, dark=dark) + f'<ellipse cx="128" cy="226" rx="77" ry="12" fill="#49345c" opacity=".15" filter="url(#soft)"/><g filter="url(#shadow)">{art}</g><path d="M74 64 Q86 53 98 58" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" role="img" aria-label="{escape(form)} game piece">{content}</svg>\n'

for asset_id, data in ART.items():
    (OUT / f"{asset_id}.svg").write_text(create_svg(asset_id, data), encoding="utf-8")
print(f"Generated {len(ART)} local theme-piece SVGs in {OUT}")
