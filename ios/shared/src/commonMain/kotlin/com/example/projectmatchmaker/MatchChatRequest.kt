package com.example.projectmatchmaker

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** A navigation event, not a permanent filter for the conversations screen. */
internal class MatchChatRequest(initialMatchId: Int?) {
    private var lastRequest = initialMatchId
    var pendingId: Int? by mutableStateOf(initialMatchId)
        private set

    fun update(matchId: Int?) {
        if (matchId != lastRequest) {
            lastRequest = matchId
            pendingId = matchId
        }
    }

    fun complete(matchId: Int): Boolean {
        if (pendingId != matchId) return false
        pendingId = null
        return true
    }
}
