package expo.modules.micromontre

import java.io.File
import java.io.RandomAccessFile

/**
 * Ecrit un fichier WAV PCM 16 bits little-endian.
 *
 * L entete est reserve a l ouverture puis complete a la fermeture, quand la
 * taille reelle des donnees est connue. A la fermeture, un bloc LIST/INFO
 * standard est ajoute apres les donnees : il porte la date de creation et le
 * nom du logiciel, de sorte que l horodatage voyage avec le fichier lui-meme
 * et non seulement dans un journal a cote. Les lecteurs audio ignorent ce bloc.
 */
internal class EnregistreurWav(
  private val fichier: File,
  private val frequence: Int,
  private val canaux: Int = 1
) {
  private var flux: RandomAccessFile? = null
  private var octetsPcm: Long = 0

  fun ouvrir() {
    fichier.parentFile?.mkdirs()
    val f = RandomAccessFile(fichier, "rw")
    f.setLength(0)
    f.write(ByteArray(TAILLE_ENTETE))
    flux = f
    octetsPcm = 0
  }

  fun ecrire(tampon: ByteArray, taille: Int) {
    flux?.write(tampon, 0, taille)
    octetsPcm += taille
  }

  /**
   * Complete l entete RIFF, ajoute le bloc LIST/INFO puis ferme le fichier.
   * Retourne le nombre d octets PCM ecrits.
   */
  fun fermer(dateIso: String, logiciel: String): Long {
    val f = flux ?: return octetsPcm
    try {
      var position = TAILLE_ENTETE + octetsPcm
      // Un bloc RIFF se termine toujours sur une frontiere paire.
      if (octetsPcm % 2L == 1L) {
        f.seek(position)
        f.write(0)
        position += 1
      }
      val info = blocInfo(dateIso, logiciel)
      f.seek(position)
      f.write(info)
      val tailleFichier = position + info.size
      f.seek(0)
      f.write(entete(octetsPcm, tailleFichier))
      f.setLength(tailleFichier)
    } finally {
      f.close()
      flux = null
    }
    return octetsPcm
  }

  fun dureeMs(): Long {
    val octetsParSeconde = frequence.toLong() * canaux * 2
    if (octetsParSeconde == 0L) return 0
    return octetsPcm * 1000 / octetsParSeconde
  }

  // --- construction des blocs ------------------------------------------------

  private class Tampon(taille: Int) {
    val octets = ByteArray(taille)
    var i = 0
    fun ascii(texte: String) {
      for (c in texte) octets[i++] = c.code.toByte()
    }
    fun entier32(valeur: Long) {
      octets[i++] = (valeur and 0xFF).toByte()
      octets[i++] = ((valeur shr 8) and 0xFF).toByte()
      octets[i++] = ((valeur shr 16) and 0xFF).toByte()
      octets[i++] = ((valeur shr 24) and 0xFF).toByte()
    }
    fun entier16(valeur: Int) {
      octets[i++] = (valeur and 0xFF).toByte()
      octets[i++] = ((valeur shr 8) and 0xFF).toByte()
    }
    fun texteTermine(texte: String) {
      for (c in texte) octets[i++] = c.code.toByte()
      octets[i++] = 0
      if (i % 2 == 1) octets[i++] = 0   // remplissage sur frontiere paire
    }
  }

  /** Taille occupee par un sous-bloc INFO : 8 octets d entete + texte + NUL + remplissage. */
  private fun tailleSousBloc(texte: String): Int {
    val brut = texte.length + 1
    return 8 + brut + (brut % 2)
  }

  private fun blocInfo(dateIso: String, logiciel: String): ByteArray {
    val corps = 4 + tailleSousBloc(dateIso) + tailleSousBloc(logiciel)
    val t = Tampon(8 + corps)
    t.ascii("LIST")
    t.entier32(corps.toLong())
    t.ascii("INFO")
    t.ascii("ICRD")                                   // date de creation
    t.entier32((dateIso.length + 1).toLong())
    t.texteTermine(dateIso)
    t.ascii("ISFT")                                   // logiciel d enregistrement
    t.entier32((logiciel.length + 1).toLong())
    t.texteTermine(logiciel)
    return t.octets
  }

  private fun entete(tailleDonnees: Long, tailleFichier: Long): ByteArray {
    val octetsParSeconde = frequence * canaux * 2
    val alignementBloc = canaux * 2
    val t = Tampon(TAILLE_ENTETE)
    t.ascii("RIFF")
    t.entier32(tailleFichier - 8)
    t.ascii("WAVE")
    t.ascii("fmt ")
    t.entier32(16)                  // taille du bloc fmt
    t.entier16(1)                   // format PCM
    t.entier16(canaux)
    t.entier32(frequence.toLong())
    t.entier32(octetsParSeconde.toLong())
    t.entier16(alignementBloc)
    t.entier16(16)                  // bits par echantillon
    t.ascii("data")
    t.entier32(tailleDonnees)
    return t.octets
  }

  private companion object {
    const val TAILLE_ENTETE = 44
  }
}
