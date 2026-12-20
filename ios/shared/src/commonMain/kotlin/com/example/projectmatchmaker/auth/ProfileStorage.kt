package com.example.projectmatchmaker.auth

import com.example.projectmatchmaker.ProfileData
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/** Persists non-secret profile fields on the device; JWTs remain in TokenStorage. */
object ProfileStorage {
    private val json = Json { ignoreUnknownKeys = true }

    fun save(profile: ProfileData) {
        val key = profile.email.trim().lowercase()
        val old = readCache()
        val accounts = (old.accounts - key + (key to profile)).entries.toList().takeLast(10).associate { it.toPair() }
        runCatching { json.encodeToString(ProfileCache(key, accounts)) }.onSuccess(ProfileStorageBackend::save)
    }

    private fun readCache(): ProfileCache = decodeProfileCache(ProfileStorageBackend.load())

    fun load(): ProfileData? = readCache().let { it.accounts[it.active] }
    fun loadForAccount(email: String): ProfileData? = readCache().accounts[email.trim().lowercase()]
    fun clear() = ProfileStorageBackend.clear()
}

internal fun decodeProfileCache(encoded: String?): ProfileCache {
    val json = Json { ignoreUnknownKeys = true }
    return encoded?.let { encoded ->
        runCatching { json.decodeFromString<ProfileCache>(encoded) }.getOrNull()
            ?: runCatching { json.decodeFromString<ProfileData>(encoded) }.getOrNull()?.let {
                val key = it.email.trim().lowercase()
                ProfileCache(key, mapOf(key to it))
            }
    } ?: ProfileCache("", emptyMap())

}

@Serializable
internal data class ProfileCache(val active: String, val accounts: Map<String, ProfileData>)

expect object ProfileStorageBackend {
    fun initialize()
    fun save(value: String)
    fun load(): String?
    fun clear()
}
