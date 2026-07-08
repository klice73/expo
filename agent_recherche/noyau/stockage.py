"""
stockage.py
Stockage local : SQLite comme source de verite, exports CSV et JSON.
Les instantanes APES sont ajoutes en mode append seulement (jamais ecrases),
conformement a la regle : toujours ajouter une nouvelle entree datee.
Accents francais partout, aucun tiret comme ponctuation.
"""

from __future__ import annotations
import csv
import json
import sqlite3
from pathlib import Path
from typing import Iterable

from noyau.schema import Enregistrement


class Stockage:
    def __init__(self, chemin_db: str = "sortie/agent_recherche.db"):
        self.chemin = Path(chemin_db)
        self.chemin.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(self.chemin)
        self.conn.row_factory = sqlite3.Row
        self._init_tables()

    def _init_tables(self) -> None:
        cur = self.conn.cursor()
        cur.execute("""
            CREATE TABLE IF NOT EXISTS enregistrements (
                id TEXT PRIMARY KEY,
                type TEXT, titre TEXT, source TEXT, url TEXT,
                date_publication TEXT, date_acces TEXT,
                identifiant_perenne TEXT, auteurs TEXT, resume TEXT,
                mots_cles TEXT, statut_lien TEXT,
                dimensions_poetics TEXT, variables_indices TEXT
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS apes_instantanes (
                version TEXT, horodatage TEXT, p_e REAL,
                ic_bas REAL, ic_haut REAL,
                p_base REAL, p_contexte REAL, p_dynamique REAL, p_catalyseur REAL,
                poetics_global REAL, charge_json TEXT
            )
        """)
        self.conn.commit()

    # ---- enregistrements -----------------------------------------------------

    def inserer(self, e: Enregistrement) -> bool:
        """Insere un enregistrement. Retourne False si l'id existe deja."""
        try:
            self.conn.execute(
                """INSERT INTO enregistrements VALUES
                   (:id,:type,:titre,:source,:url,:date_publication,:date_acces,
                    :identifiant_perenne,:auteurs,:resume,:mots_cles,:statut_lien,
                    :dimensions_poetics,:variables_indices)""",
                e.to_dict(),
            )
            self.conn.commit()
            return True
        except sqlite3.IntegrityError:
            return False

    def lister(self) -> list[dict]:
        cur = self.conn.execute("SELECT * FROM enregistrements")
        return [dict(r) for r in cur.fetchall()]

    def maj_dimensions(self, id_: str, dims: str, indices: str) -> None:
        self.conn.execute(
            "UPDATE enregistrements SET dimensions_poetics=?, variables_indices=? WHERE id=?",
            (dims, indices, id_),
        )
        self.conn.commit()

    # ---- instantanes APES (append seulement) --------------------------------

    def enregistrer_instantane(self, instantane: dict) -> None:
        self.conn.execute(
            """INSERT INTO apes_instantanes VALUES
               (?,?,?,?,?,?,?,?,?,?,?)""",
            (
                instantane["version"], instantane["horodatage"], instantane["p_e"],
                instantane["ic_bas"], instantane["ic_haut"],
                instantane["p_base"], instantane["p_contexte"],
                instantane["p_dynamique"], instantane["p_catalyseur"],
                instantane["poetics_global"], json.dumps(instantane, ensure_ascii=False),
            ),
        )
        self.conn.commit()

    def historique_apes(self) -> list[dict]:
        cur = self.conn.execute(
            "SELECT version,horodatage,p_e,ic_bas,ic_haut FROM apes_instantanes ORDER BY horodatage"
        )
        return [dict(r) for r in cur.fetchall()]

    # ---- exports ------------------------------------------------------------

    def exporter_csv(self, chemin: str = "sortie/resultats.csv") -> None:
        lignes = self.lister()
        if not lignes:
            return
        Path(chemin).parent.mkdir(parents=True, exist_ok=True)
        with open(chemin, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=lignes[0].keys())
            w.writeheader()
            w.writerows(lignes)

    def exporter_json(self, chemin: str = "sortie/resultats.json") -> None:
        Path(chemin).parent.mkdir(parents=True, exist_ok=True)
        with open(chemin, "w", encoding="utf-8") as f:
            json.dump(self.lister(), f, ensure_ascii=False, indent=2)

    def fermer(self) -> None:
        self.conn.close()
