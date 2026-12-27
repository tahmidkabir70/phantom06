package com.phantom.browser

import android.net.Uri
import java.net.URLDecoder

/**
 * Client-side adult / 18+ content filter and SafeSearch helper for Android WebView.
 *
 * Honest limitation: URL/keyword filtering and SafeSearch reduce exposure to
 * explicit websites and search queries, but cannot guarantee 100% blocking of
 * every image, video, or user-generated post inside third-party social platforms.
 */
object ContentSafetyFilter {

    private val blockedHostKeywords = listOf(
        "pornhub", "xvideos", "xnxx", "xhamster", "redtube", "youporn", "tube8",
        "spankbang", "chaturbate", "stripchat", "cam4", "bongacams", "camsoda",
        "onlyfans", "brazzers", "bangbros", "naughtyamerica", "realitykings",
        "eporner", "hqporner", "tnaflix", "motherless", "rule34", "nhentai",
        "hanime", "hentaihaven", "e-hentai", "exhentai", "erome", "fapello",
        "coomer", "redgifs", "pornmd", "gotporn", "drtuber", "txxx", "hclips",
        "upornia", "beeg", "daftsex", "sxyprn", "xfree", "sexvid", "porntrex",
        "pornone", "pornhat", "xxxvideos", "adulttime", "manyvids", "fansly",
        "clips4sale", "livejasmin", "myfreecams", "flirt4free", "streamate"
    )

    private val blockedExactHosts = setOf(
        "porn.com", "sex.com", "xxx.com", "nsfw.com", "18plus.com",
        "javhd.com", "jable.tv", "missav.com", "missav.ws", "supjav.com",
        "javguru.com", "jav.guru"
    )

    private val explicitTermRegex = Regex(
        """\b(porn|porno|pornography|xxx|hentai|nsfw|nudes|naked\s+girls|naked\s+women|explicit\s+video|adult\s+video|adult\s+videos|18\+\s*video|18\+\s*videos|sex\s+video|sex\s+videos|sex\s+tape|hardcore\s+sex|blowjob|handjob|camgirl|webcam\s+sex|escort\s+service|strip\s*club|boobs|pussy|dick\s+pic|erotic\s+video|jav\s+uncensored|onlyfans\s+leak)\b""",
        RegexOption.IGNORE_CASE
    )

    fun isAdultText(raw: String): Boolean {
        if (raw.isBlank()) return false
        val decoded = runCatching {
            URLDecoder.decode(raw.replace("+", " "), "UTF-8")
        }.getOrDefault(raw)
        return explicitTermRegex.containsMatchIn(decoded)
    }

    fun isAdultUri(uri: Uri): Boolean {
        val host = uri.host?.lowercase()?.removePrefix("www.").orEmpty()
        if (host.isNotEmpty()) {
            if (blockedExactHosts.contains(host)) return true
            if (blockedExactHosts.any { host.endsWith(".$it") }) return true
            if (blockedHostKeywords.any { host.contains(it) }) return true
        }
        val pathAndQuery = "${uri.encodedPath.orEmpty()} ${uri.encodedQuery.orEmpty()}"
        return isAdultText(pathAndQuery)
    }

    fun isAdultUrl(url: String): Boolean {
        val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return isAdultText(url)
        return isAdultUri(uri)
    }

    fun enforceSafeSearch(url: String): String {
        val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return url
        val host = uri.host?.lowercase()?.removePrefix("www.").orEmpty()

        return when {
            host == "duckduckgo.com" || host.endsWith(".duckduckgo.com") -> {
                upsertQueryParam(uri, "kp", "1")
            }
            host == "google.com" || host.startsWith("google.") || host.endsWith(".google.com") -> {
                upsertQueryParam(uri, "safe", "active")
            }
            host == "bing.com" || host.endsWith(".bing.com") -> {
                upsertQueryParam(uri, "adlt", "strict")
            }
            else -> url
        }
    }

    private fun upsertQueryParam(uri: Uri, key: String, value: String): String {
        val builder = uri.buildUpon().clearQuery()
        var replaced = false
        for (name in uri.queryParameterNames) {
            if (name == key) {
                builder.appendQueryParameter(key, value)
                replaced = true
            } else {
                for (existing in uri.getQueryParameters(name)) {
                    builder.appendQueryParameter(name, existing)
                }
            }
        }
        if (!replaced) {
            builder.appendQueryParameter(key, value)
        }
        return builder.build().toString()
    }
}
