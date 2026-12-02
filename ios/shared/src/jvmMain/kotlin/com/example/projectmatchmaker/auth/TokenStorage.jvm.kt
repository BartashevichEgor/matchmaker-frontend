package com.example.projectmatchmaker.auth

actual object TokenStorage {
    private var token: String? = null
    private var refreshToken: String? = null

    actual fun saveRefreshToken(token: String) { refreshToken = token }
    actual fun getRefreshToken(): String? = refreshToken

    actual fun saveToken(token: String) {
        this.token = token
    }

    actual fun getToken(): String? = token

    actual fun clearToken() {
        token = null
        refreshToken = null
    }
}

