package expo.modules.micromontre

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.pow
import kotlin.math.sqrt

class MicroMontreModule : Module() {

  private val contexte: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val gestionnaireAudio: AudioManager
    get() = contexte.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  @Volatile private var enCours = false
  private var fil: Thread? = null
  private var enregistreur: AudioRecord? = null
  private var ecrivain: EnregistreurWav? = null
  private var fichierCourant: File? = null
  private var modeAudioPrecedent: Int = AudioManager.MODE_NORMAL
  private var scoActif = false
  @Volatile private var gainLineaire: Float = 1f
  private var debutMs: Long = 0
  private var gainDbCourant: Double = 0.0

  override fun definition() = ModuleDefinition {
    Name("MicroMontre")

    Events(EVENEMENT_NIVEAU, EVENEMENT_STATUT)

    OnDestroy {
      arreterTout()
    }

    /** Liste les entrees audio vues par Android et dit si un micro Bluetooth est disponible. */
    AsyncFunction("listerEntrees") {
      val entrees = gestionnaireAudio.getDevices(AudioManager.GET_DEVICES_INPUTS)
      val descriptions = entrees.map { appareil ->
        mapOf(
          "nom" to appareil.productName.toString(),
          "type" to nomDuType(appareil.type),
          "bluetooth" to (appareil.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO)
        )
      }
      val micBluetooth = entrees.firstOrNull { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO }
      mapOf(
        "microBluetoothDisponible" to (micBluetooth != null),
        "nomMicroBluetooth" to (micBluetooth?.productName?.toString() ?: ""),
        "scoPrisEnCharge" to gestionnaireAudio.isBluetoothScoAvailableOffCall,
        "entrees" to descriptions
      )
    }

    /**
     * Demarre la capture.
     * @param gainDb amplification appliquee aux echantillons, en decibels.
     * @param appelVirtuel bascule le telephone en mode communication et force la
     *        liaison SCO : c est ce qui permet d utiliser le micro de la montre.
     */
    AsyncFunction("demarrer") { gainDb: Double, appelVirtuel: Boolean ->
      if (enCours) throw CodedException("Un enregistrement est deja en cours.")
      verifierPermission()

      gainLineaire = 10.0.pow(gainDb / 20.0).toFloat()
      gainDbCourant = gainDb
      debutMs = System.currentTimeMillis()

      if (appelVirtuel) {
        activerSco()
        val relie = attendreSco()
        envoyerStatut(
          if (relie) "sco_actif" else "sco_absent",
          if (relie) {
            "Liaison audio Bluetooth etablie."
          } else {
            "Aucune liaison audio Bluetooth : le micro du telephone sera utilise."
          }
        )
      }

      val source = if (appelVirtuel) {
        MediaRecorder.AudioSource.VOICE_COMMUNICATION
      } else {
        MediaRecorder.AudioSource.MIC
      }

      val frequences = if (appelVirtuel) {
        intArrayOf(16000, 8000, 44100)
      } else {
        intArrayOf(44100, 16000, 8000)
      }

      var cree: AudioRecord? = null
      var frequenceRetenue = 0
      var tailleTampon = 0
      for (frequence in frequences) {
        val minimum = AudioRecord.getMinBufferSize(
          frequence,
          AudioFormat.CHANNEL_IN_MONO,
          AudioFormat.ENCODING_PCM_16BIT
        )
        if (minimum <= 0) continue
        val taille = minimum * 2
        val candidat = try {
          AudioRecord(
            source,
            frequence,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            taille
          )
        } catch (erreur: SecurityException) {
          throw CodedException("Permission micro refusee.", erreur)
        } catch (erreur: IllegalArgumentException) {
          null
        }
        if (candidat != null && candidat.state == AudioRecord.STATE_INITIALIZED) {
          cree = candidat
          frequenceRetenue = frequence
          tailleTampon = taille
          break
        }
        candidat?.release()
      }

      val micro = cree ?: run {
        desactiverSco()
        throw CodedException("Impossible d ouvrir une entree audio sur cet appareil.")
      }

      // Oriente explicitement la capture vers le micro Bluetooth quand il existe.
      if (appelVirtuel) {
        val cible = gestionnaireAudio
          .getDevices(AudioManager.GET_DEVICES_INPUTS)
          .firstOrNull { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO }
        if (cible != null) micro.setPreferredDevice(cible)
      }

      val dossier = File(contexte.filesDir, "enregistrements")
      val fichier = File(dossier, "montre-${System.currentTimeMillis()}.wav")
      val sortie = EnregistreurWav(fichier, frequenceRetenue)
      sortie.ouvrir()

      enregistreur = micro
      ecrivain = sortie
      fichierCourant = fichier
      enCours = true
      micro.startRecording()

      fil = Thread { boucleDeCapture(micro, sortie, tailleTampon) }.also { it.start() }

      mapOf(
        "chemin" to fichier.absolutePath,
        "frequence" to frequenceRetenue,
        "source" to if (appelVirtuel) "communication" else "micro",
        "viaBluetooth" to scoActif,
        "debut" to horodatage(debutMs)
      )
    }

    /** Ajuste l amplification sans interrompre l enregistrement. */
    AsyncFunction("reglerGain") { gainDb: Double ->
      gainLineaire = 10.0.pow(gainDb / 20.0).toFloat()
      gainDb
    }

    AsyncFunction("arreter") {
      if (!enCours) throw CodedException("Aucun enregistrement en cours.")
      val fichier = fichierCourant
      val debut = debutMs
      val gain = gainDbCourant
      val duree = arreterTout()
      val fin = System.currentTimeMillis()

      if (fichier == null || !fichier.exists()) {
        throw CodedException("Le fichier d enregistrement est introuvable.")
      }

      // L empreinte est calculee sur le fichier definitif : toute modification
      // ulterieure, meme d un seul octet, la change.
      val empreinte = empreinte(fichier)
      val entree = mapOf(
        "chemin" to fichier.absolutePath,
        "nom" to fichier.name,
        "debut" to horodatage(debut),
        "fin" to horodatage(fin),
        "dureeMs" to duree,
        "octets" to fichier.length(),
        "sha256" to empreinte,
        "gainDb" to gain,
        "appareil" to "${Build.MANUFACTURER} ${Build.MODEL}",
        "android" to Build.VERSION.RELEASE
      )
      ecrireJournal(fichier, entree)
      entree
    }

    AsyncFunction("supprimer") { chemin: String ->
      val fichier = File(chemin)
      val dossierAutorise = File(contexte.filesDir, "enregistrements").canonicalPath
      if (!fichier.canonicalPath.startsWith(dossierAutorise)) {
        throw CodedException("Chemin hors du dossier des enregistrements.")
      }
      journalDe(fichier).delete()
      fichier.delete()
    }

    AsyncFunction("lister") {
      val dossier = File(contexte.filesDir, "enregistrements")
      val fichiers = dossier.listFiles { f -> f.name.endsWith(".wav") }
        ?.sortedByDescending { it.lastModified() } ?: emptyList()
      fichiers.map { fichier ->
        val journal = lireJournal(fichier)
        mapOf(
          "chemin" to fichier.absolutePath,
          "nom" to fichier.name,
          "octets" to fichier.length(),
          "modifieLe" to fichier.lastModified(),
          "debut" to (journal?.optString("debut") ?: ""),
          "fin" to (journal?.optString("fin") ?: ""),
          "dureeMs" to (journal?.optLong("dureeMs") ?: 0L),
          "sha256" to (journal?.optString("sha256") ?: ""),
          "gainDb" to (journal?.optDouble("gainDb") ?: 0.0),
          "appareil" to (journal?.optString("appareil") ?: "")
        )
      }
    }
  }

  // --- capture ---------------------------------------------------------------

  private fun boucleDeCapture(micro: AudioRecord, sortie: EnregistreurWav, tailleTampon: Int) {
    val echantillons = ShortArray(tailleTampon / 2)
    val octets = ByteArray(echantillons.size * 2)
    var dernierEnvoi = 0L

    try {
      while (enCours) {
        val lus = micro.read(echantillons, 0, echantillons.size)
        if (lus <= 0) continue

        var sommeCarres = 0.0
        var ecretes = 0
        val gain = gainLineaire

        for (i in 0 until lus) {
          var valeur = (echantillons[i] * gain).toInt()
          if (valeur > 32767) {
            valeur = 32767
            ecretes++
          } else if (valeur < -32768) {
            valeur = -32768
            ecretes++
          }
          sommeCarres += valeur.toDouble() * valeur.toDouble()
          octets[i * 2] = (valeur and 0xFF).toByte()
          octets[i * 2 + 1] = ((valeur shr 8) and 0xFF).toByte()
        }

        sortie.ecrire(octets, lus * 2)

        val maintenant = System.currentTimeMillis()
        if (maintenant - dernierEnvoi >= INTERVALLE_NIVEAU_MS) {
          dernierEnvoi = maintenant
          val rms = sqrt(sommeCarres / lus) / 32768.0
          sendEvent(
            EVENEMENT_NIVEAU,
            mapOf(
              "niveau" to rms.coerceIn(0.0, 1.0),
              "ecrete" to (ecretes > lus / 50),
              "dureeMs" to sortie.dureeMs()
            )
          )
        }
      }
    } catch (erreur: Throwable) {
      envoyerStatut("erreur", erreur.message ?: "Erreur pendant la capture.")
    }
  }

  /** Arrete tout proprement et retourne la duree enregistree en millisecondes. */
  private fun arreterTout(): Long {
    if (!enCours && enregistreur == null) return 0
    val micro = enregistreur

    // L ordre compte. AudioRecord.read() est bloquant et ne revient que lorsque
    // son tampon est plein ; sur une liaison Bluetooth qui se degrade, cela peut
    // durer indefiniment. Appeler stop() EN PREMIER le fait revenir tout de suite.
    // Signaler la fin de boucle avant d arreter la capture laisserait le fil
    // bloque, et l arret n aboutirait jamais.
    try {
      if (micro != null && micro.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
        micro.stop()
      }
    } catch (_: IllegalStateException) {
      // La capture etait deja arretee.
    }

    enCours = false
    try {
      fil?.join(DELAI_ARRET_MS)
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    }
    val filEncoreVivant = fil?.isAlive == true
    fil = null

    // Liberer pendant qu un fil lit encore ferait planter la couche native :
    // en cas de fil recalcitrant, on prefere abandonner l objet au ramasse-miettes.
    if (!filEncoreVivant) {
      micro?.release()
    } else {
      envoyerStatut("arret_partiel", "La capture a ete arretee sans attendre la fin du fil.")
    }
    enregistreur = null

    val duree = ecrivain?.dureeMs() ?: 0
    ecrivain?.fermer(horodatage(debutMs), LOGICIEL)
    ecrivain = null

    desactiverSco()
    return duree
  }

  // --- liaison Bluetooth -----------------------------------------------------

  private fun activerSco() {
    val audio = gestionnaireAudio
    modeAudioPrecedent = audio.mode
    audio.mode = AudioManager.MODE_IN_COMMUNICATION

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val cible = audio.availableCommunicationDevices
        .firstOrNull { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO }
      if (cible != null) {
        scoActif = audio.setCommunicationDevice(cible)
      }
    } else {
      @Suppress("DEPRECATION")
      audio.startBluetoothSco()
      @Suppress("DEPRECATION")
      audio.isBluetoothScoOn = true
      scoActif = true
    }
  }

  /** La liaison SCO met environ une seconde a s etablir : on patiente avant de capturer. */
  private fun attendreSco(): Boolean {
    val limite = System.currentTimeMillis() + DELAI_SCO_MS
    while (System.currentTimeMillis() < limite) {
      val relie = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        gestionnaireAudio.communicationDevice?.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO
      } else {
        @Suppress("DEPRECATION")
        gestionnaireAudio.isBluetoothScoOn
      }
      if (relie) return true
      try {
        Thread.sleep(100)
      } catch (_: InterruptedException) {
        Thread.currentThread().interrupt()
        return false
      }
    }
    return false
  }

  private fun desactiverSco() {
    if (!scoActif) return
    val audio = gestionnaireAudio
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        audio.clearCommunicationDevice()
      } else {
        @Suppress("DEPRECATION")
        audio.isBluetoothScoOn = false
        @Suppress("DEPRECATION")
        audio.stopBluetoothSco()
      }
    } finally {
      audio.mode = modeAudioPrecedent
      scoActif = false
    }
  }

  // --- utilitaires -----------------------------------------------------------

  private fun verifierPermission() {
    val accorde = contexte.checkSelfPermission(Manifest.permission.RECORD_AUDIO)
    if (accorde != PackageManager.PERMISSION_GRANTED) {
      throw CodedException("La permission d acces au micro n est pas accordee.")
    }
  }

  private fun envoyerStatut(code: String, message: String) {
    sendEvent(EVENEMENT_STATUT, mapOf("code" to code, "message" to message))
  }

  /** Date locale au format ISO 8601 avec decalage horaire, ex : 2026-11-29T16:47:03-05:00 */
  private fun horodatage(millis: Long): String {
    if (millis <= 0) return ""
    val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.CANADA_FRENCH)
    return format.format(Date(millis))
  }

  /**
   * Empreinte SHA-256 du fichier definitif. Deux enregistrements identiques
   * octet pour octet donnent la meme empreinte ; un seul octet modifie la change
   * entierement. C est ce qui permet de demontrer qu un fichier n a pas ete retouche.
   */
  private fun empreinte(fichier: File): String {
    val condenseur = MessageDigest.getInstance("SHA-256")
    fichier.inputStream().use { flux ->
      val tampon = ByteArray(1 shl 16)
      while (true) {
        val lus = flux.read(tampon)
        if (lus <= 0) break
        condenseur.update(tampon, 0, lus)
      }
    }
    return condenseur.digest().joinToString("") { octet -> "%02x".format(octet) }
  }

  /** Fichier journal accompagnant un enregistrement : meme nom, extension .json */
  private fun journalDe(fichier: File): File =
    File(fichier.parentFile, fichier.name.removeSuffix(".wav") + ".json")

  private fun ecrireJournal(fichier: File, entree: Map<String, Any?>) {
    try {
      val objet = JSONObject()
      for ((cle, valeur) in entree) objet.put(cle, valeur)
      journalDe(fichier).writeText(objet.toString(2))
    } catch (erreur: Throwable) {
      envoyerStatut("journal", "Journal non ecrit : ${erreur.message}")
    }
  }

  private fun lireJournal(fichier: File): JSONObject? {
    val journal = journalDe(fichier)
    if (!journal.exists()) return null
    return try {
      JSONObject(journal.readText())
    } catch (_: Throwable) {
      null
    }
  }

  private fun nomDuType(type: Int): String = when (type) {
    AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> "Bluetooth (micro)"
    AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "Bluetooth A2DP (sortie seule)"
    AudioDeviceInfo.TYPE_BUILTIN_MIC -> "Micro du telephone"
    AudioDeviceInfo.TYPE_WIRED_HEADSET -> "Casque filaire"
    AudioDeviceInfo.TYPE_USB_DEVICE, AudioDeviceInfo.TYPE_USB_HEADSET -> "USB"
    AudioDeviceInfo.TYPE_TELEPHONY -> "Telephonie"
    else -> "Type $type"
  }

  private companion object {
    const val EVENEMENT_NIVEAU = "onNiveau"
    const val EVENEMENT_STATUT = "onStatut"
    const val INTERVALLE_NIVEAU_MS = 80L
    const val DELAI_SCO_MS = 4000L
    const val DELAI_ARRET_MS = 2000L
    const val LOGICIEL = "Micro Montre 1.2"
  }
}
