"""Draw the original, interchangeable Word Chain character artwork with Pillow."""
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "client/src/assets/animal-characters"
SIZE = 128
SCALE = 3
INK = "#25243c"
CREAM = "#fff0db"

PALETTES = {
    "fox": {"classic": "#ec834d", "dusk": "#7893cd", "mint": "#6dbf9e", "berry": "#d27da1",
            "sunny": "#f2b64f", "sky": "#7db4e8"},
    "panda": {"classic": "#f4ddbd", "dusk": "#a9bbea", "mint": "#a6dec0", "berry": "#f2adcb",
              "sunny": "#f7d88a", "sky": "#b4d9f7"},
    "frog": {"classic": "#96cb64", "dusk": "#8c9de0", "mint": "#64c5ae", "berry": "#df8aaf",
             "sunny": "#c9d64f", "sky": "#82c4ea"},
    "cat": {"classic": "#b3b0c5", "dusk": "#8fa0d6", "mint": "#7fc7ab", "berry": "#d98bb0",
            "sunny": "#e6c05f", "sky": "#9cc4ec"},
}


def mix(color, other, amount):
    left, right = ImageColor.getrgb(color), ImageColor.getrgb(other)
    return tuple(round(a + (b - a) * amount) for a, b in zip(left, right))


class Layer:
    def __init__(self):
        self.image = Image.new("RGBA", (SIZE * SCALE, SIZE * SCALE))
        self.pen = ImageDraw.Draw(self.image)

    def ellipse(self, bounds, fill, outline=None, width=3):
        self.pen.ellipse(tuple(n * SCALE for n in bounds), fill, outline, width * SCALE)

    def line(self, points, fill=INK, width=3):
        points = [(round(x * SCALE), round(y * SCALE)) for x, y in points]
        self.pen.line(points, fill, width * SCALE, joint="curve")
        radius = width * SCALE / 2
        for x, y in (points[0], points[-1]):
            self.pen.ellipse((x-radius, y-radius, x+radius, y+radius), fill)

    def path(self, start, curves, fill, outline=None, width=3):
        points = [start]
        for control_a, control_b, end in curves:
            origin = points[-1]
            for step in range(1, 17):
                t = step / 16
                u = 1 - t
                points.append(tuple(
                    u**3 * a + 3*u*u*t*b + 3*u*t*t*c + t**3*d
                    for a, b, c, d in zip(origin, control_a, control_b, end)
                ))
        if fill:
            self.pen.polygon([(round(x * SCALE), round(y * SCALE)) for x, y in points], fill)
        if outline:
            self.line(points, outline, width)

    def save(self, name):
        OUTPUT.mkdir(parents=True, exist_ok=True)
        self.image.resize((SIZE, SIZE), Image.Resampling.LANCZOS).save(OUTPUT / f"{name}.webp", lossless=True)


def draw_animal(animal, tone, color):
    layer = Layer()
    shade = mix(color, INK, .23)
    light = mix(color, CREAM, .43)
    layer.ellipse((21, 97, 107, 123), shade, INK)

    if animal == "fox":
        for ear in [
            ((22, 63), [((14, 45), (14, 19), (21, 10)), ((30, 8), (46, 24), (53, 39)), ((43, 55), (30, 65), (22, 63))]),
            ((106, 63), [((114, 45), (114, 19), (107, 10)), ((98, 8), (82, 24), (75, 39)), ((85, 55), (98, 65), (106, 63))]),
        ]:
            layer.path(*ear, shade, INK)
        layer.path((25, 45), [((21, 34), (22, 23), (24, 20)), ((31, 22), (39, 31), (43, 40)), ((38, 45), (31, 48), (25, 45))], light)
        layer.path((103, 45), [((107, 34), (106, 23), (104, 20)), ((97, 22), (89, 31), (85, 40)), ((90, 45), (97, 48), (103, 45))], light)
        layer.path((64, 28), [
            ((88, 27), (100, 42), (107, 60)), ((111, 68), (118, 71), (122, 74)),
            ((119, 85), (106, 93), (93, 94)), ((88, 108), (75, 114), (64, 113)),
            ((53, 114), (40, 108), (35, 94)), ((22, 93), (9, 85), (6, 74)),
            ((10, 71), (17, 68), (21, 60)), ((28, 42), (40, 27), (64, 28)),
        ], color, INK)
        layer.path((64, 78), [
            ((90, 72), (98, 78), (116, 76)), ((112, 88), (99, 92), (91, 92)),
            ((84, 105), (74, 109), (64, 109)), ((54, 109), (44, 105), (37, 92)),
            ((29, 92), (16, 88), (12, 76)), ((30, 78), (38, 72), (64, 78)),
        ], CREAM)
        layer.ellipse((57, 80, 71, 90), INK)
    elif animal == "panda":
        patch = mix(color, INK, .86)
        for x in (32, 96):
            layer.ellipse((x-20, 12, x+20, 52), patch, INK)
            layer.ellipse((x-11, 21, x+11, 43), shade)
        layer.ellipse((15, 26, 113, 113), color, INK)
        for x in (45, 83):
            layer.ellipse((x-15, 51, x+15, 84), mix(color, INK, .62))
        layer.ellipse((51, 77, 77, 100), light)
        layer.ellipse((58, 79, 70, 88), INK)
    elif animal == "cat":
        # Shorter kitten ears, cheek whiskers and a navy nose triangle keep the
        # cat distinct from the fox's tall ears and wide muzzle.
        for ear in [
            ((31, 50), [((26, 39), (25, 27), (28, 18)), ((34, 23), (40, 29), (46, 39)), ((42, 45), (36, 48), (31, 50))]),
            ((97, 50), [((102, 39), (103, 27), (100, 18)), ((94, 23), (88, 29), (82, 39)), ((90, 45), (92, 48), (97, 50))]),
        ]:
            layer.path(*ear, shade, INK)
        layer.path((34, 46), [((31, 37), (30, 29), (32, 24)), ((36, 28), (40, 33), (43, 39)), ((40, 43), (37, 45), (34, 46))], light)
        layer.path((94, 46), [((97, 37), (98, 29), (96, 24)), ((92, 28), (88, 33), (85, 39)), ((88, 43), (91, 45), (94, 46))], light)
        layer.ellipse((19, 27, 109, 113), color, INK)
        layer.ellipse((26, 72, 102, 110), CREAM)
        layer.path((59, 80), [((61, 83), (63, 87), (64, 89)), ((66, 87), (68, 83), (69, 80)), ((66, 78), (62, 78), (59, 80))], INK)
        layer.line([(22, 73), (33, 75)], width=2)
        layer.line([(21, 78), (32, 79)], width=2)
        layer.line([(25, 91), (36, 89)], width=2)
        layer.line([(106, 73), (95, 75)], width=2)
        layer.line([(107, 78), (96, 79)], width=2)
        layer.line([(103, 91), (92, 89)], width=2)
    else:
        layer.path((64, 39), [
            ((74, 38), (75, 25), (89, 23)), ((105, 21), (113, 37), (109, 53)),
            ((110, 68), (120, 71), (115, 91)), ((111, 107), (88, 114), (64, 114)),
            ((40, 114), (17, 107), (13, 91)), ((8, 71), (18, 68), (19, 53)),
            ((15, 37), (23, 21), (39, 23)), ((53, 25), (54, 38), (64, 39)),
        ], color, INK)
        layer.ellipse((27, 82, 101, 107), light)
        for x in (43, 85):
            layer.ellipse((x-14, 30, x+10, 55), light)
        for x in (60, 68):
            layer.ellipse((x-1, 78, x+1, 80), shade)

    for x in (33, 95):
        layer.ellipse((x-6, 81, x+6, 87), "#ed9294")
    layer.save(f"{animal}-{tone}")


def draw_faces():
    for face in ("bright", "sleepy", "cheeky"):
        layer = Layer()
        for x in (45, 83):
            if face == "sleepy" or (face == "cheeky" and x == 83):
                layer.path((x-7, 67), [((x-5, 62), (x+4, 62), (x+7, 67))], None, INK)
            else:
                layer.ellipse((x-6, 59, x+6, 73), "#fff9eb")
                layer.ellipse((x-4, 60, x+5, 72), INK)
                layer.ellipse((x-2, 62, x+1, 65), "#ffffff")
        if face == "bright":
            layer.path((54, 93), [((60, 101), (68, 101), (74, 93))], None, INK)
        elif face == "sleepy":
            layer.path((59, 94), [((62, 96), (66, 96), (69, 94))], None, INK)
        else:
            layer.path((55, 94), [((61, 99), (70, 100), (76, 89))], None, INK)
        layer.save(f"face-{face}")


def draw_hair():
    layer = Layer()
    layer.path((43, 42), [
        ((40, 23), (54, 13), (77, 16)), ((68, 19), (72, 23), (83, 23)),
        ((82, 32), (72, 38), (61, 36)), ((55, 37), (49, 42), (43, 42)),
    ], "#493a70", INK)
    layer.path((48, 31), [((54, 23), (60, 21), (66, 21))], None, "#9e8abd", 2)
    layer.save("hair-swoop")

    layer = Layer()
    layer.path((46, 40), [
        ((42, 32), (45, 25), (54, 22)), ((53, 19), (53, 15), (55, 11)),
        ((65, 18), (66, 23), (66, 25)), ((68, 20), (76, 19), (80, 21)),
        ((77, 27), (86, 30), (81, 38)), ((78, 46), (55, 47), (46, 40)),
    ], "#f1d46f", INK)
    layer.path((52, 36), [((54, 30), (59, 29), (63, 30))], None, "#ffefae", 2)
    layer.save("hair-tuft")


def draw_accessories():
    layer = Layer()
    layer.line([(24, 62), (32, 64)], INK)
    layer.line([(96, 64), (104, 62)], INK)
    layer.line([(56, 64), (72, 64)], INK)
    for x in (45, 83):
        layer.ellipse((x-14, 52, x+14, 78), None, INK, 4)
        layer.path((x-10, 56), [((x-7, 53), (x-4, 53), (x-2, 53))], None, "#f3c579", 2)
    layer.save("accessory-glasses")

    layer = Layer()
    layer.path((94, 32), [((78, 23), (77, 32), (83, 45)), ((87, 49), (93, 42), (95, 39))], "#f36a7f", INK)
    layer.path((97, 33), [((110, 20), (119, 25), (115, 40)), ((113, 47), (103, 43), (97, 39))], "#f36a7f", INK)
    layer.ellipse((89, 30, 102, 42), "#ffd37b", INK)
    layer.save("accessory-bow")

    layer = Layer()
    layer.path((36, 103), [
        ((49, 114), (80, 114), (90, 102)), ((96, 105), (97, 110), (94, 114)),
        ((85, 124), (44, 126), (33, 113)), ((31, 109), (33, 105), (36, 103)),
    ], "#ef6b5e", INK)
    layer.path((90, 111), [((89, 118), (93, 125), (99, 125)), ((105, 121), (101, 115), (96, 111))], "#ef6b5e", INK)
    layer.path((41, 110), [((50, 116), (76, 118), (87, 111))], None, "#ffcb84", 2)
    layer.save("accessory-scarf")


if __name__ == "__main__":
    import sys
    if sys.argv[1:]:
        # Targeted regeneration: `python draw-animal-characters.py cat-sunny fox-sky`
        for target in sys.argv[1:]:
            animal, tone = target.rsplit("-", 1)
            draw_animal(animal, tone, PALETTES[animal][tone])
    else:
        for animal, palette in PALETTES.items():
            for tone, color in palette.items():
                draw_animal(animal, tone, color)
        draw_faces()
        draw_hair()
        draw_accessories()
