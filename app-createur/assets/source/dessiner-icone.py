"""Dessine l'icone de Ma Boutique : un sac de boutique dont le flanc laisse
voir les blocs empiles de la page de vente que l'application genere."""
from PIL import Image, ImageDraw

VERT = (47, 111, 78, 255)
VERT_CLAIR = (62, 140, 100, 255)
BLANC = (255, 255, 255, 255)
RIEN = (0, 0, 0, 0)

BASE = 1024
SUR = 4          # suréchantillonnage
S = BASE * SUR


def glyphe(dessin, cx, cy, t, couleur, creux):
    """Sac de boutique. `t` = hauteur totale, anse comprise."""
    corps_h = 0.74 * t
    corps_l = 0.86 * t
    corps_haut = cy + t / 2 - corps_h
    rayon = 0.11 * t

    # Anse : arc epais au-dessus du corps
    trait_anse = 0.075 * t
    r_anse = 0.21 * t
    cy_anse = corps_haut + trait_anse * 0.2
    dessin.arc(
        [cx - r_anse, cy_anse - r_anse, cx + r_anse, cy_anse + r_anse],
        start=180, end=360, fill=couleur, width=int(trait_anse))

    # Corps du sac
    dessin.rounded_rectangle(
        [cx - corps_l / 2, corps_haut, cx + corps_l / 2, cy + t / 2],
        radius=rayon, fill=couleur)

    # --- Blocs de la page de vente, evides dans le flanc ---
    bloc_l = 0.46 * t
    bloc_h = 0.105 * t
    ecart = 0.105 * t
    premier = corps_haut + 0.245 * t
    for i, part in enumerate((1.0, 0.58)):
        haut = premier + i * (bloc_h + ecart)
        dessin.rounded_rectangle(
            [cx - bloc_l / 2, haut, cx - bloc_l / 2 + bloc_l * part, haut + bloc_h],
            radius=bloc_h / 2, fill=creux)


def fond_degrade(taille):
    img = Image.new('RGBA', (taille, taille), VERT)
    d = ImageDraw.Draw(img)
    for y in range(taille):
        k = y / (taille - 1)
        d.line(
            [(0, y), (taille, y)],
            fill=(
                int(VERT_CLAIR[0] + (VERT[0] - VERT_CLAIR[0]) * k),
                int(VERT_CLAIR[1] + (VERT[1] - VERT_CLAIR[1]) * k),
                int(VERT_CLAIR[2] + (VERT[2] - VERT_CLAIR[2]) * k),
                255))
    return img


def reduire(img):
    return img.resize((BASE, BASE), Image.LANCZOS)


# 1. Icone pleine : glyphe blanc sur fond vert, creux rendus au fond.
plein = fond_degrade(S)
glyphe(ImageDraw.Draw(plein), S / 2, S / 2, 0.68 * S, BLANC, creux=VERT)
reduire(plein).save('icone-pleine.png')

# 2. Calque avant de l'icone adaptative : glyphe seul, creux transparents,
#    contenu dans la zone sure centrale.
avant = Image.new('RGBA', (S, S), RIEN)
glyphe(ImageDraw.Draw(avant), S / 2, S / 2, 0.52 * S, BLANC, creux=RIEN)
reduire(avant).save('icone-adaptative.png')

# 3. Image de demarrage.
demarrage = Image.new('RGBA', (S, S), RIEN)
glyphe(ImageDraw.Draw(demarrage), S / 2, S / 2, 0.44 * S, BLANC, creux=RIEN)
reduire(demarrage).save('icone-demarrage.png')

print('3 images generees')
