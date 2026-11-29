package expo.modules.micromontre

import java.io.File
import java.io.RandomAccessFile

/**
 * Ecrit un fichier WAV PCM 16 bits little-endian.
 * L entete est reserve a l ouverture puis complete a la fermeture, quand la
 * taille reelle des donnees est connue.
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

  /** Complete l entete RIFF et ferme le fichier. Retourne le nombre d octets PCM ecrits. */
  fun fermer(): Long {
    val f = flux ?: return octetsPcm
    try {
      f.seek(0)
      f.write(entete(octetsPcm))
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

  private fun entete(tailleDonnees: Long): ByteArray {
    val octetsParSeconde = frequence * canaux * 2
    val alignementBloc = canaux * 2
    val tampon = ByteArray(TAILLE_ENTETE)
    var i = 0

    fun ascii(texte: String) {
      for (c in texte) tampon[i++] = c.code.toByte()
    }
    fun entier32(valeur: Long) {
      tampon[i++] = (valeur and 0xFF).toByte()
      tampon[i++] = ((valeur shr 8) and 0xFF).toByte()
      tampon[i++] = ((valeur shr 16) and 0xFF).toByte()
      tampon[i++] = ((valeur shr 24) and 0xFF).toByte()
    }
    fun entier16(valeur: Int) {
      tampon[i++] = (valeur and 0xFF).toByte()
      tampon[i++] = ((valeur shr 8) and 0xFF).toByte()
    }

    ascii("RIFF")
    entier32(36 + tailleDonnees)
    ascii("WAVE")
    ascii("fmt ")
    entier32(16)            // taille du bloc fmt
    entier16(1)             // format PCM
    entier16(canaux)
    entier32(frequence.toLong())
    entier32(octetsParSeconde.toLong())
    entier16(alignementBloc)
    entier16(16)            // bits par echantillon
    ascii("data")
    entier32(tailleDonnees)
    return tampon
  }

  private companion object {
    const val TAILLE_ENTETE = 44
  }
}
