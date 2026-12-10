package com.example.projectmatchmaker

/** Keeps acknowledgement IDs so a retry never resends confirmed messages. */
internal class BroadcastDelivery(private val batchId: String) {
    val deliveredIds = mutableSetOf<String>()

    suspend fun send(
        recipientIds: List<String>,
        body: String,
        onDelivered: (String) -> Unit = {},
        deliver: suspend (String, String, String) -> Unit,
    ) {
        require(body.isNotBlank())
        require(recipientIds.isNotEmpty())
        for (recipientId in recipientIds.distinct().filterNot(deliveredIds::contains)) {
            deliver(recipientId, "$batchId-$recipientId", body.trim())
            deliveredIds += recipientId
            onDelivered(recipientId)
        }
    }
}
