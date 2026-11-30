package expo.modules.micromontre

import android.Manifest
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothHeadset
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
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
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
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
  private var profilCasque: BluetoothHeadset? = null
  private var appareilDicte: BluetoothDevice? = null
  @Volatile private var dicteeActive = false
  private var derniereErreurCopie: String = ""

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
    /**
     * @param source "telephone" (micro de l appareil), "montre" (liaison mains
     *        libres classique, vue comme un appel par la montre) ou
     *        "montre_discret" (liaison annoncee comme reconnaissance vocale :
     *        certains appareils n allument alors pas leur ecran).
     */
    AsyncFunction("demarrer") { gainDb: Double, source: String ->
      if (enCours) throw CodedException("Un enregistrement est deja en cours.")
      verifierPermission()

      val viaMontre = source != "telephone"
      val discret = source == "montre_discret"

      gainLineaire = 10.0.pow(gainDb / 20.0).toFloat()
      gainDbCourant = gainDb
      debutMs = System.currentTimeMillis()

      if (viaMontre) {
        val relie = if (discret) demarrerDictee() else { activerSco(); attendreSco() }
        envoyerStatut(
          if (relie) "sco_actif" else "sco_absent",
          when {
            relie && discret -> "Liaison ouverte en reconnaissance vocale."
            relie -> "Liaison audio Bluetooth etablie."
            else -> "Aucune liaison audio Bluetooth : le micro du telephone sera utilise."
          }
        )
      }

      val sourceAudio = when {
        discret -> MediaRecorder.AudioSource.VOICE_RECOGNITION
        viaMontre -> MediaRecorder.AudioSource.VOICE_COMMUNICATION
        else -> MediaRecorder.AudioSource.MIC
      }

      val frequences = if (viaMontre) {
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
            sourceAudio,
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
      if (viaMontre) {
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
        "source" to source,
        "viaBluetooth" to (scoActif || dicteeActive),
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
      val cheminPublic = copierVersTelechargements(fichier)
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
        "android" to Build.VERSION.RELEASE,
        "cheminPublic" to cheminPublic,
        "erreurCopie" to derniereErreurCopie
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
      supprimerCopiePublique(fichier.name)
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
          "appareil" to (journal?.optString("appareil") ?: ""),
          "cheminPublic" to (journal?.optString("cheminPublic") ?: "")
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

    arreterDictee()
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

  /**
   * Ouvre la liaison audio en l annoncant comme une RECONNAISSANCE VOCALE
   * (commande AT+BVRA du profil mains libres) au lieu d un appel entrant.
   * C est la seule difference que le protocole offre, et beaucoup d appareils
   * n allument leur ecran que pour un appel : c est ce qui rend ce mode discret.
   * Le micrologiciel de la montre reste seul juge, le resultat n est pas garanti.
   *
   * Retourne vrai quand la liaison audio est reellement etablie.
   */
  private fun demarrerDictee(): Boolean {
    val profil = obtenirProfilCasque() ?: run {
      envoyerStatut("profil_absent", "Profil mains libres indisponible sur cet appareil.")
      return false
    }
    try {
      val appareil = profil.connectedDevices.firstOrNull() ?: run {
        envoyerStatut("montre_absente", "Aucun peripherique mains libres connecte.")
        return false
      }
      appareilDicte = appareil

      if (!profil.startVoiceRecognition(appareil)) {
        appareilDicte = null
        throw CodedException(
          "Cette montre refuse le mode discret. Choisis l appel virtuel a la place."
        )
      }
      dicteeActive = true

      val limite = System.currentTimeMillis() + DELAI_SCO_MS
      while (System.currentTimeMillis() < limite) {
        if (profil.isAudioConnected(appareil)) return true
        try {
          Thread.sleep(100)
        } catch (_: InterruptedException) {
          Thread.currentThread().interrupt()
          return false
        }
      }
      return false
    } catch (erreur: SecurityException) {
      throw CodedException("Permission Bluetooth refusee.", erreur)
    }
  }

  private fun arreterDictee() {
    if (!dicteeActive) return
    val profil = profilCasque
    val appareil = appareilDicte
    try {
      if (profil != null && appareil != null) profil.stopVoiceRecognition(appareil)
    } catch (_: SecurityException) {
      // La liaison se fermera d elle-meme avec la fin de la capture.
    } finally {
      dicteeActive = false
      appareilDicte = null
    }
  }

  /** Le profil mains libres s obtient de facon asynchrone : on patiente brievement. */
  private fun obtenirProfilCasque(): BluetoothHeadset? {
    profilCasque?.let { return it }
    val adaptateur =
      (contexte.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
        ?: return null

    val verrou = CountDownLatch(1)
    val demande = adaptateur.getProfileProxy(
      contexte,
      object : BluetoothProfile.ServiceListener {
        override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
          if (profile == BluetoothProfile.HEADSET) profilCasque = proxy as BluetoothHeadset
          verrou.countDown()
        }

        override fun onServiceDisconnected(profile: Int) {
          if (profile == BluetoothProfile.HEADSET) profilCasque = null
        }
      },
      BluetoothProfile.HEADSET
    )
    if (!demande) return null
    try {
      verrou.await(DELAI_PROFIL_MS, TimeUnit.MILLISECONDS)
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    }
    return profilCasque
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

  /**
   * Depose une copie de l enregistrement dans un dossier public, consultable
   * depuis un gestionnaire de fichiers et conserve si l application est
   * desinstallee. L original prive reste la reference.
   *
   * MediaStore est capricieux sur l accord entre le type MIME et la collection :
   * un fichier audio range dans Telechargements peut etre refuse sans lever
   * d exception, insert() renvoyant simplement null. On essaie donc plusieurs
   * combinaisons, de la plus souhaitable a la plus sure, et on retient la
   * premiere qui aboutit.
   *
   * Retourne le chemin lisible, ou une chaine vide en cas d echec complet.
   */
  private fun copierVersTelechargements(fichier: File): String {
    derniereErreurCopie = ""
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      derniereErreurCopie = "Android anterieur a 10"
      return ""
    }

    val tentatives = listOf(
      Triple(
        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
        Environment.DIRECTORY_DOWNLOADS + "/" + DOSSIER_PUBLIC,
        "audio/wav"
      ),
      Triple(
        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
        Environment.DIRECTORY_DOWNLOADS + "/" + DOSSIER_PUBLIC,
        "application/octet-stream"
      ),
      Triple(
        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
        Environment.DIRECTORY_MUSIC + "/" + DOSSIER_PUBLIC,
        "audio/wav"
      )
    )

    val echecs = StringBuilder()
    for ((collection, chemin, typeMime) in tentatives) {
      try {
        val resultat = deposer(fichier, collection, chemin, typeMime)
        if (resultat.isNotEmpty()) return resultat
        echecs.append("$chemin ($typeMime) refuse ; ")
      } catch (erreur: Throwable) {
        echecs.append("$chemin : ${erreur.message} ; ")
      }
    }
    derniereErreurCopie = echecs.toString().trimEnd(' ', ';')
    return ""
  }

  private fun deposer(
    fichier: File,
    collection: android.net.Uri,
    cheminRelatif: String,
    typeMime: String
  ): String {
    val resolveur = contexte.contentResolver
    val valeurs = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, fichier.name)
      put(MediaStore.MediaColumns.MIME_TYPE, typeMime)
      put(MediaStore.MediaColumns.RELATIVE_PATH, cheminRelatif)
      // Tant que IS_PENDING vaut 1, le fichier reste invisible aux autres
      // applications : elles ne verront jamais une copie a moitie ecrite.
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }

    val uri = resolveur.insert(collection, valeurs) ?: return ""
    var octets = 0L
    try {
      val sortie = resolveur.openOutputStream(uri)
        ?: throw IllegalStateException("flux de sortie indisponible")
      sortie.use { destination ->
        fichier.inputStream().use { source -> octets = source.copyTo(destination) }
      }
    } catch (erreur: Throwable) {
      // Ne pas laisser derriere nous une entree vide et invisible.
      try {
        resolveur.delete(uri, null, null)
      } catch (_: Throwable) {
      }
      throw erreur
    }

    val fin = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
    resolveur.update(uri, fin, null, null)
    if (octets == 0L) return ""
    return "$cheminRelatif/${fichier.name}"
  }

  private fun supprimerCopiePublique(nom: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
    val collections = listOf(
      MediaStore.Downloads.EXTERNAL_CONTENT_URI,
      MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
    )
    for (collection in collections) {
      try {
        contexte.contentResolver.delete(
          collection,
          "${MediaStore.MediaColumns.DISPLAY_NAME} = ?",
          arrayOf(nom)
        )
      } catch (_: Throwable) {
        // La copie publique restera ; l original prive est bien supprime.
      }
    }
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
    const val DELAI_PROFIL_MS = 3000L
    const val LOGICIEL = "Micro Montre 1.3"
    const val DOSSIER_PUBLIC = "MicroMontre"
  }
}
