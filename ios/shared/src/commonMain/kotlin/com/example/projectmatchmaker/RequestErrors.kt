package com.example.projectmatchmaker

import com.example.projectmatchmaker.network.ApiException
import kotlinx.coroutines.CancellationException

internal fun Throwable.toUserMessage(): String {
    if (this is CancellationException) throw this
    if (this is IllegalArgumentException || this is IllegalStateException)
        return message ?: "Проверьте заполненные поля."
    return when ((this as? ApiException)?.statusCode) {
        401 -> "Сессия истекла. Войдите снова."
        403 -> "Действие недоступно. Проверьте подтверждение почты и публикацию анкеты."
        404 -> "Карточка больше недоступна. Обновите список."
        409 -> "Данные изменились. Обновите страницу и повторите действие."
        422 -> "Проверьте поля: название, описание, специализацию и навыки."
        429 -> "Слишком много запросов. Подождите немного и повторите."
        else -> "Не удалось связаться с сервером. Проверьте соединение и повторите."
    }
}
