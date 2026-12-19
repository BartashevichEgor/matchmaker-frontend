package com.example.projectmatchmaker.auth

import com.example.projectmatchmaker.network.AuthApi
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

class AuthRepository(
    private val api: AuthApi = AuthApi(),
) {
    private val refreshMutex = Mutex()
    fun hasSavedSession(): Boolean = !TokenStorage.getToken().isNullOrBlank()

    suspend fun login(email: String, password: String): Result<Unit> = authRequest {
        val tokens = api.login(email, password)
        require(tokens.accessToken.isNotBlank()) { "Сервер вернул пустой токен" }
        TokenStorage.saveToken(tokens.accessToken)
        TokenStorage.saveRefreshToken(tokens.refreshToken)
    }

    suspend fun register(username: String, email: String, password: String, mode: String): Result<Unit> = authRequest {
        // Backend требует подтвердить email перед первым входом.
        api.register(username, email, password, mode)
    }

    suspend fun verifyEmail(email: String, code: String): Result<Unit> = authRequest {
        api.verifyEmail(email, code)
    }

    suspend fun resendVerification(email: String): Result<Unit> = authRequest {
        api.resendVerification(email)
    }

    suspend fun forgotPassword(email: String): Result<Unit> = authRequest {
        api.forgotPassword(email)
    }

    suspend fun resetPassword(email: String, code: String, password: String): Result<Unit> = authRequest {
        api.resetPassword(email, code, password)
    }

    suspend fun logoutFromServer(): Result<Unit> = authRequest {
        TokenStorage.getRefreshToken()?.takeIf { it.isNotBlank() }?.let { api.logout(it) }
        TokenStorage.clearToken()
    }

    suspend fun refreshSession(): Result<Unit> {
        val original = TokenStorage.getToken()
        return refreshMutex.withLock {
            if (TokenStorage.getToken() != original && hasSavedSession()) return@withLock Result.success(Unit)
            authRequest {
                val refresh = TokenStorage.getRefreshToken() ?: error("Сессия истекла. Войдите снова.")
                val tokens = api.refresh(refresh)
                TokenStorage.saveToken(tokens.accessToken)
                TokenStorage.saveRefreshToken(tokens.refreshToken)
            }
        }
    }

    fun logout() {
        TokenStorage.clearToken()
    }

    fun close() {
        api.close()
    }

    private suspend fun authRequest(block: suspend () -> Unit): Result<Unit> = try {
        block()
        Result.success(Unit)
    } catch (error: Throwable) {
        if (error is CancellationException) throw error
        val technicalMessage = error.message.orEmpty()
        val userMessage = when {
            technicalMessage.contains("timeout", ignoreCase = true) ->
                "Сервер не отвечает. Убедитесь, что backend запущен на порту 8000."

            technicalMessage.contains("failed to connect", ignoreCase = true) ||
                technicalMessage.contains("connection refused", ignoreCase = true) ->
                "Не удалось подключиться к серверу. Проверьте запуск backend."

            else -> technicalMessage.ifBlank { "Не удалось выполнить запрос" }
        }

        Result.failure(IllegalStateException(userMessage, error))
    }
}

