package com.cartridge.app.platform

import io.ktor.client.HttpClient
import io.ktor.client.request.prepareGet
import io.ktor.client.statement.bodyAsChannel
import io.ktor.http.contentLength
import io.ktor.http.isSuccess
import io.ktor.utils.io.readAvailable
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.IO
import kotlinx.coroutines.withContext
import okio.FileSystem
import okio.HashingSink
import okio.Path
import okio.Path.Companion.toPath
import okio.blackholeSink
import okio.buffer
import okio.openZip
import okio.use
import platform.Foundation.NSApplicationSupportDirectory
import platform.Foundation.NSFileManager
import platform.Foundation.NSURL
import platform.Foundation.NSURLIsExcludedFromBackupKey
import platform.Foundation.NSUserDomainMask

/** Downloaded games live in Application Support/games/<slug>/ (excluded from iCloud backup: re-downloadable). */
internal val gamesRoot: Path by lazy {
    val support = NSFileManager.defaultManager
        .URLsForDirectory(NSApplicationSupportDirectory, NSUserDomainMask).first() as NSURL
    val root = support.path!!.toPath() / "games"
    FileSystem.SYSTEM.createDirectories(root)
    @OptIn(ExperimentalForeignApi::class)
    NSURL.fileURLWithPath(root.toString()).setResourceValue(true, NSURLIsExcludedFromBackupKey, null)
    root
}

actual class GameStorage {
    private val fs = FileSystem.SYSTEM

    actual fun localEntry(slug: String): String? {
        val dir = gamesRoot / slug
        return ENTRY_CANDIDATES.firstOrNull { fs.metadataOrNull(dir / it)?.isRegularFile == true }
            ?.let { "$slug/$it" }
    }

    actual fun isInstalled(slug: String): Boolean = localEntry(slug) != null

    actual fun needsUpdate(slug: String, sha256: String): Boolean =
        isInstalled(slug) && !installedSha(slug).equals(sha256, ignoreCase = true)

    /** "" for installs without the marker (treated as stale), like Android. */
    private fun installedSha(slug: String): String =
        runCatching { fs.read(shaMarker(slug)) { readUtf8() }.trim() }.getOrDefault("")

    private fun shaMarker(slug: String): Path = gamesRoot / ".$slug.sha256"

    actual fun delete(slug: String) {
        fs.deleteRecursively(gamesRoot / slug)
        fs.delete(shaMarker(slug))
    }

    actual suspend fun resolve(
        slug: String,
        packageUrl: String?,
        packageSha256: String?,
        playUrl: String?,
        onProgress: (Float) -> Unit,
    ): GameSource {
        localEntry(slug)?.let { entry ->
            // Newer package published: try to update, keep the installed copy when offline.
            val stale = !packageUrl.isNullOrBlank() && !packageSha256.isNullOrBlank() &&
                !installedSha(slug).equals(packageSha256, ignoreCase = true)
            if (!stale) return GameSource.Local(entry)
            return runCatching { GameSource.Local(downloadPackage(slug, packageUrl!!, packageSha256, onProgress)) }
                .getOrElse { GameSource.Local(entry) }
        }
        if (!packageUrl.isNullOrBlank()) {
            return GameSource.Local(downloadPackage(slug, packageUrl, packageSha256, onProgress))
        }
        if (!playUrl.isNullOrBlank()) {
            val host = NSURL.URLWithString(playUrl)?.host
            if (host != null) return GameSource.Remote(playUrl, host)
        }
        throw IllegalStateException("No playable source for $slug")
    }

    // ponytail: no fallback to the other API base URLs (Android retries backend-hosted packages);
    // every catalog package lives on GitHub Pages now.
    actual suspend fun downloadPackage(
        slug: String,
        packageUrl: String,
        packageSha256: String?,
        onProgress: (Float) -> Unit,
    ): String = withContext(Dispatchers.IO) {
        val tmp = gamesRoot / ".$slug.zip.tmp"
        try {
            download(packageUrl, tmp, onProgress)
            if (!packageSha256.isNullOrBlank() && !sha256(tmp).equals(packageSha256, ignoreCase = true)) {
                throw IllegalStateException("Package checksum mismatch")
            }
            val target = gamesRoot / slug
            fs.deleteRecursively(target)
            fs.createDirectories(target)
            unzip(tmp, target)
            if (!packageSha256.isNullOrBlank()) fs.write(shaMarker(slug)) { writeUtf8(packageSha256.lowercase()) }
        } finally {
            fs.delete(tmp)
        }
        localEntry(slug) ?: throw IllegalStateException("Package has no index.html")
    }

    // ponytail: mirroring play-URL-only games (no package) isn't ported to iOS; every catalog
    // game ships a package. Port Android's Mirrorer if creators start submitting URL-only games.
    actual suspend fun mirrorRemote(
        slug: String,
        url: String,
        onProgress: (Float) -> Unit,
    ): String = throw UnsupportedOperationException("Offline copies need a game package on iOS")

    private suspend fun download(url: String, target: Path, onProgress: (Float) -> Unit) {
        client.prepareGet(url).execute { response ->
            if (!response.status.isSuccess()) throw IllegalStateException("HTTP ${response.status.value}")
            val total = response.contentLength() ?: -1L
            val channel = response.bodyAsChannel()
            val buffer = ByteArray(64 * 1024)
            var read = 0L
            fs.write(target) {
                while (true) {
                    val n = channel.readAvailable(buffer, 0, buffer.size)
                    if (n < 0) break
                    write(buffer, 0, n)
                    read += n
                    if (total > 0) onProgress((read.toFloat() / total).coerceIn(0f, 1f))
                }
            }
        }
    }

    private fun sha256(file: Path): String {
        val hashing = HashingSink.sha256(blackholeSink())
        fs.source(file).buffer().use { it.readAll(hashing) }
        return hashing.hash.hex()
    }

    /** okio's zip paths are rooted at "/" and normalized, so `..` entries can't escape [target]. */
    private fun unzip(zip: Path, target: Path) {
        val zipFs = fs.openZip(zip)
        val root = "/".toPath()
        for (entry in zipFs.listRecursively(root)) {
            if (zipFs.metadata(entry).isDirectory) continue
            val out = target / entry.relativeTo(root)
            out.parent?.let { fs.createDirectories(it) }
            zipFs.source(entry).use { src -> fs.write(out) { writeAll(src) } }
        }
    }

    private companion object {
        val ENTRY_CANDIDATES = listOf("index.html", "index.htm")
        val client by lazy { HttpClient() }
    }
}
