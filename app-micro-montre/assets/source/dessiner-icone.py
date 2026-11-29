"""Dessine l'icone de Micro Montre : une montre dont le cadran est un micro."""
from PIL import Image, ImageDraw

VERT = (15, 123, 99, 255)
VERT_CLAIR = (26, 158, 128, 255)
BLANC = (255, 255, 255, 255)
RIEN = (0, 0, 0, 0)

BASE = 1024
SUR = 4          # suréchantillonnage
S = BASE * SUR


def glyphe(dessin, cx, cy, t, couleur, creux):
    """Montre vue de face. `t` = hauteur totale, bracelets compris."""
    cote = 0.60 * t                 # côté du boîtier
    rayon = 0.18 * t                # arrondi du boîtier
    larg_bracelet = 0.34 * t
    r_bracelet = 0.09 * t

    # Bracelets (dessinés avant le boîtier pour passer dessous)
    dessin.rounded_rectangle(
        [cx - larg_bracelet / 2, cy - t / 2, cx + larg_bracelet / 2, cy - cote / 2 + rayon * 0.4],
        radius=r_bracelet, fill=couleur)
    dessin.rounded_rectangle(
        [cx - larg_bracelet / 2, cy + cote / 2 - rayon * 0.4, cx + larg_bracelet / 2, cy + t / 2],
        radius=r_bracelet, fill=couleur)

    # Boîtier
    dessin.rounded_rectangle(
        [cx - cote / 2, cy - cote / 2, cx + cote / 2, cy + cote / 2],
        radius=rayon, fill=couleur)

    # Couronne, à droite du boîtier
    cr_l, cr_h = 0.045 * t, 0.10 * t
    dessin.rounded_rectangle(
        [cx + cote / 2 - 0.004 * t, cy - cr_h / 2, cx + cote / 2 + cr_l, cy + cr_h / 2],
        radius=cr_l / 2, fill=couleur)

    # --- Micro évidé dans le cadran ---
    caps_l = 0.135 * t
    caps_h = 0.245 * t
    caps_haut = cy - 0.155 * t
    dessin.rounded_rectangle(
        [cx - caps_l / 2, caps_haut, cx + caps_l / 2, caps_haut + caps_h],
        radius=caps_l / 2, fill=creux)

    # Berceau : demi-cercle sous la capsule
    trait = 0.040 * t
    r_berceau = 0.125 * t
    cy_berceau = caps_haut + caps_h - 0.055 * t
    dessin.arc(
        [cx - r_berceau, cy_berceau - r_berceau, cx + r_berceau, cy_berceau + r_berceau],
        start=10, end=170, fill=creux, width=int(trait))

    # Pied
    pied_haut = cy_berceau + r_berceau - trait / 2
    dessin.rounded_rectangle(
        [cx - trait / 2, pied_haut, cx + trait / 2, pied_haut + 0.075 * t],
        radius=trait / 2, fill=creux)
    # Socle
    socle_l = 0.135 * t
    dessin.rounded_rectangle(
        [cx - socle_l / 2, pied_haut + 0.062 * t, cx + socle_l / 2, pied_haut + 0.062 * t + trait],
        radius=trait / 2, fill=creux)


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


# 1. Icone pleine : glyphe blanc sur fond vert
plein = fond_degrade(S)
glyphe(ImageDraw.Draw(plein), S / 2, S / 2, 0.74 * S, BLANC, creux=None)
# Le creux doit laisser voir le fond : on le repasse en vert.
glyphe(ImageDraw.Draw(plein), S / 2, S / 2, 0.74 * S, BLANC, creux=VERT)
reduire(plein).save('icone-pleine.png')

# 2. Calque avant de l'icone adaptative : glyphe seul, creux transparent,
#    contenu dans la zone sure centrale (66 % du canevas).
avant = Image.new('RGBA', (S, S), RIEN)
glyphe(ImageDraw.Draw(avant), S / 2, S / 2, 0.56 * S, BLANC, creux=RIEN)
reduire(avant).save('icone-adaptative.png')

# 3. Image de demarrage : glyphe un peu plus petit, fond transparent.
demarrage = Image.new('RGBA', (S, S), RIEN)
glyphe(ImageDraw.Draw(demarrage), S / 2, S / 2, 0.46 * S, BLANC, creux=RIEN)
reduire(demarrage).save('icone-demarrage.png')

print('3 images generees')
